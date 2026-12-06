import { prisma } from "./prisma";

export interface FlatLeaderNode {
  id: string;
  supporterId: string;
  leadershipLevel: "SANCTUARY_LEAD" | "AREA_COORDINATOR" | "SUB_LEADER";
  status: "PROPOSED" | "UNDER_REVIEW" | "ACTIVE" | "SUSPENDED" | "RETIRED";
  parentLeaderId: string | null;
  proposedById?: string | null;
  approvedById?: string | null;
  approvedAt?: Date | null;
  retiredAt?: Date | null;
  approvalNotes?: string | null;
  createdAt: Date;
  supporter: {
    id: string;
    displayName: string;
    contactPhoneE164: string;
    contactEmail?: string | null;
    city?: string | null;
    stateProvince?: string | null;
  };
  parentLeader?: {
    id: string;
    leadershipLevel: string;
    supporter: {
      displayName: string;
      contactPhoneE164: string;
    };
  } | null;
  _count?: {
    childLeaders: number;
    supporterLinks: number;
  };
}

export interface HierarchyTreeNode extends FlatLeaderNode {
  children: HierarchyTreeNode[];
  directSupporterCount: number;
  totalSubtreeSupportersCount: number;
}

/**
 * Checks whether assigning candidateParentId as the parent of leaderNodeId
 * would introduce a circular reference in the leadership tree.
 */
export async function checkHierarchyCycle(
  leaderNodeId: string,
  candidateParentId: string | null
): Promise<{ isCycle: boolean; error?: string }> {
  if (!candidateParentId) {
    return { isCycle: false };
  }

  // 1. Direct self-parenting check
  if (leaderNodeId === candidateParentId) {
    return {
      isCycle: true,
      error: "A leader cannot be their own reporting parent.",
    };
  }

  // 2. Traverse upwards from candidateParentId to check if leaderNodeId is an ancestor
  let currentParentId: string | null = candidateParentId;
  const visited = new Set<string>();

  while (currentParentId) {
    if (visited.has(currentParentId)) {
      return {
        isCycle: true,
        error: "Existing cycle detected in ancestor chain.",
      };
    }
    visited.add(currentParentId);

    if (currentParentId === leaderNodeId) {
      return {
        isCycle: true,
        error: `Circular reporting detected: Assigning this parent would create a loop because leader ${leaderNodeId} is already an ancestor of candidate parent ${candidateParentId}.`,
      };
    }

    const parentNode: { parentLeaderId: string | null } | null = await prisma.leaderNetworkNode.findUnique({
      where: { id: currentParentId },
      select: { parentLeaderId: true },
    });

    currentParentId = parentNode?.parentLeaderId || null;
  }

  return { isCycle: false };
}

/**
 * Recursively retrieves all leader node IDs in the subtree under a given leader (inclusive or exclusive).
 */
export async function getSubtreeLeaderIds(
  rootLeaderId: string,
  includeRoot: boolean = true
): Promise<string[]> {
  const result: string[] = includeRoot ? [rootLeaderId] : [];
  const queue: string[] = [rootLeaderId];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const children = await prisma.leaderNetworkNode.findMany({
      where: { parentLeaderId: currentId },
      select: { id: true },
    });

    for (const child of children) {
      result.push(child.id);
      queue.push(child.id);
    }
  }

  return result;
}

/**
 * Builds a hierarchical tree structure from flat leader nodes.
 */
export function buildHierarchyTree(nodes: FlatLeaderNode[]): HierarchyTreeNode[] {
  const nodeMap = new Map<string, HierarchyTreeNode>();
  const rootNodes: HierarchyTreeNode[] = [];

  // Initialize nodes in map
  for (const node of nodes) {
    nodeMap.set(node.id, {
      ...node,
      children: [],
      directSupporterCount: node._count?.supporterLinks || 0,
      totalSubtreeSupportersCount: node._count?.supporterLinks || 0,
    });
  }

  // Build parent-child relationships
  for (const node of nodes) {
    const treeNode = nodeMap.get(node.id)!;
    if (node.parentLeaderId && nodeMap.has(node.parentLeaderId)) {
      const parent = nodeMap.get(node.parentLeaderId)!;
      parent.children.push(treeNode);
    } else {
      rootNodes.push(treeNode);
    }
  }

  // Calculate cumulative subtree counts
  function calculateSubtreeCounts(node: HierarchyTreeNode): number {
    let total = node.directSupporterCount;
    for (const child of node.children) {
      total += calculateSubtreeCounts(child);
    }
    node.totalSubtreeSupportersCount = total;
    return total;
  }

  for (const root of rootNodes) {
    calculateSubtreeCounts(root);
  }

  return rootNodes;
}
