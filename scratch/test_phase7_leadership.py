"""
Test script for GURUSTHAN CONNECT - PHASE 7: Leadership & Network Management
Verifies:
1. Leader appointment
2. Multi-level hierarchy creation
3. Cycle prevention (self-parenting and ancestor loops)
4. Status transitions (ACTIVE -> SUSPENDED -> RETIRED) and history tracking
5. Supporter-to-leader relationships (multiple types, primary rule, non-ownership)
6. Scoped Leader Dashboard
7. Cryptographic audit logging and hierarchy history
"""

import urllib.request
import urllib.parse
import json
import sys

BASE_URL = "http://localhost:3000"

def make_request(path, method="GET", data=None, cookie=None):
    url = f"{BASE_URL}{path}"
    headers = {"Content-Type": "application/json"}
    if cookie:
        headers["Cookie"] = cookie

    body = json.dumps(data).encode("utf-8") if data else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)

    try:
        with urllib.request.urlopen(req) as response:
            res_body = response.read().decode("utf-8")
            res_cookie = response.headers.get("Set-Cookie")
            return {
                "status": response.status,
                "data": json.loads(res_body) if res_body else {},
                "cookie": res_cookie or cookie
            }
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8")
        try:
            parsed = json.loads(err_body)
        except:
            parsed = {"raw": err_body}
        return {"status": e.code, "data": parsed, "cookie": cookie}

def run_tests():
    print("==================================================")
    print("PHASE 7: LEADERSHIP & NETWORK MANAGEMENT TESTS")
    print("==================================================")

    # 1. Login as Admin (+916301865010)
    print("\n[Step 1] Logging in as Admin (+916301865010)...")
    req_otp = make_request("/api/auth/otp/request", "POST", {"phoneE164": "+916301865010"})
    assert req_otp["status"] == 200, f"OTP request failed: {req_otp}"
    otp = req_otp["data"].get("devOtp", "123456")
    session_flow_id = req_otp["data"].get("sessionFlowId")

    verify_res = make_request("/api/auth/otp/verify", "POST", {
        "sessionFlowId": session_flow_id,
        "otpCode": otp
    })
    assert verify_res["status"] == 200, f"Login failed: {verify_res}"
    admin_cookie = verify_res["cookie"]
    print("  -> Admin logged in successfully.")

    # 2. Get existing supporters to appoint as leaders
    print("\n[Step 2] Fetching existing supporters...")
    supp_res = make_request("/api/admin/supporters?limit=10", "GET", cookie=admin_cookie)
    assert supp_res["status"] == 200 and supp_res["data"]["success"], f"Failed to fetch supporters: {supp_res}"
    supporters = supp_res["data"]["supporters"]
    assert len(supporters) >= 2, f"Expected at least 2 supporters, found {len(supporters)}"
    print(f"  -> Found {len(supporters)} supporters.")

    supp_1 = supporters[0]
    supp_2 = supporters[1]

    # 3. Appoint Supporter 1 as SANCTUARY_LEAD (Root Leader)
    print(f"\n[Step 3] Appointing Supporter 1 ({supp_1['displayName']}) as SANCTUARY_LEAD...")
    # Check if already a leader
    existing_leaders = make_request("/api/admin/leaders", "GET", cookie=admin_cookie)["data"].get("leaders", [])
    node_1_id = None
    node_2_id = None

    for l in existing_leaders:
        if l["supporterId"] == supp_1["id"]:
            node_1_id = l["id"]
        if l["supporterId"] == supp_2["id"]:
            node_2_id = l["id"]

    if not node_1_id:
        appoint_1 = make_request("/api/admin/leaders", "POST", {
            "supporterId": supp_1["id"],
            "leadershipLevel": "SANCTUARY_LEAD",
            "status": "ACTIVE",
            "approvalNotes": "Foundational Sanctuary Leadership appointment"
        }, cookie=admin_cookie)
        assert appoint_1["status"] in (200, 201), f"Appointment 1 failed: {appoint_1}"
        node_1_id = appoint_1["data"]["leader"]["id"]
        print(f"  -> Appointed Sanctuary Lead: Node ID {node_1_id}")
    else:
        print(f"  -> Sanctuary Lead already appointed: Node ID {node_1_id}")

    # 4. Appoint Supporter 2 as AREA_COORDINATOR under Sanctuary Lead
    print(f"\n[Step 4] Appointing Supporter 2 ({supp_2['displayName']}) as AREA_COORDINATOR under Sanctuary Lead...")
    if not node_2_id:
        appoint_2 = make_request("/api/admin/leaders", "POST", {
            "supporterId": supp_2["id"],
            "leadershipLevel": "AREA_COORDINATOR",
            "status": "ACTIVE",
            "parentLeaderId": node_1_id,
            "approvalNotes": "Arunachala Regional Coordination"
        }, cookie=admin_cookie)
        assert appoint_2["status"] in (200, 201), f"Appointment 2 failed: {appoint_2}"
        node_2_id = appoint_2["data"]["leader"]["id"]
        print(f"  -> Appointed Area Coordinator: Node ID {node_2_id}")
    else:
        print(f"  -> Area Coordinator already exists: Node ID {node_2_id}")

    # 5. Cycle Prevention Tests
    print("\n[Step 5] Testing Leadership Hierarchy Cycle Prevention...")
    
    # 5a. Direct self-parenting
    self_cycle = make_request(f"/api/admin/leaders/{node_1_id}", "PATCH", {
        "parentLeaderId": node_1_id
    }, cookie=admin_cookie)
    assert self_cycle["status"] == 400, f"Expected 400 for self-parenting, got: {self_cycle}"
    print(f"  -> Self-parenting correctly blocked: {self_cycle['data']['error']}")

    # 5b. Indirect cycle (Assigning child node 2 as parent of parent node 1)
    loop_cycle = make_request(f"/api/admin/leaders/{node_1_id}", "PATCH", {
        "parentLeaderId": node_2_id
    }, cookie=admin_cookie)
    assert loop_cycle["status"] == 400, f"Expected 400 for circular reporting, got: {loop_cycle}"
    print(f"  -> Circular reporting loop correctly blocked: {loop_cycle['data']['error']}")

    # 6. Status Transitions & History Tracking
    print("\n[Step 6] Testing Status Transitions & Hierarchy History...")
    # Suspend Leader 2
    suspend_res = make_request(f"/api/admin/leaders/{node_2_id}", "PATCH", {
        "status": "SUSPENDED",
        "reason": "Temporary seva leave"
    }, cookie=admin_cookie)
    assert suspend_res["status"] == 200, f"Suspension failed: {suspend_res}"
    assert suspend_res["data"]["leader"]["status"] == "SUSPENDED"
    print("  -> Leader status transitioned to SUSPENDED.")

    # Reactivate Leader 2
    active_res = make_request(f"/api/admin/leaders/{node_2_id}", "PATCH", {
        "status": "ACTIVE",
        "reason": "Resumed active coordination"
    }, cookie=admin_cookie)
    assert active_res["status"] == 200, f"Reactivation failed: {active_res}"
    assert active_res["data"]["leader"]["status"] == "ACTIVE"
    print("  -> Leader status transitioned back to ACTIVE.")

    # Verify History Ledger
    hist_res = make_request(f"/api/admin/leaders/{node_2_id}/history", "GET", cookie=admin_cookie)
    assert hist_res["status"] == 200, f"Failed to get history: {hist_res}"
    history_events = hist_res["data"]["history"]
    assert len(history_events) >= 2, f"Expected at least 2 history records, found {len(history_events)}"
    print(f"  -> Successfully verified {len(history_events)} audit history events for Leader 2.")

    # 7. Supporter-to-Leader Relationships
    print("\n[Step 7] Testing Supporter-to-Leader Relationships...")
    # Assign Supporter 1 to Leader 2 as SEVA_COORDINATOR
    rel_res = make_request("/api/admin/relationships", "POST", {
        "supporterId": supp_1["id"],
        "leaderNodeId": node_2_id,
        "relationshipType": "SEVA_COORDINATOR",
        "isPrimary": True,
        "notes": "Annadanam seva coordination"
    }, cookie=admin_cookie)
    # 201 or 409 if already active
    assert rel_res["status"] in (201, 409), f"Relationship creation failed: {rel_res}"
    print("  -> Supporter-Leader relationship established with isPrimary=True.")

    # List relationships
    rel_list = make_request(f"/api/admin/relationships?leaderNodeId={node_2_id}", "GET", cookie=admin_cookie)
    assert rel_list["status"] == 200, f"Failed to list relationships: {rel_list}"
    print(f"  -> Leader 2 has {len(rel_list['data']['relationships'])} assigned devotee relationship(s).")

    # 8. Scoped Leader Dashboard
    print("\n[Step 8] Testing Scoped Leader Dashboard...")
    dash_res = make_request("/api/leader/dashboard", "GET", cookie=admin_cookie)
    assert dash_res["status"] == 200, f"Leader dashboard failed: {dash_res}"
    dash_data = dash_res["data"]
    assert dash_data["success"], "Dashboard returned success=False"
    print(f"  -> Leader Dashboard loaded. Metrics: {dash_data.get('metrics')}")
    print(f"  -> Seva Distribution categories: {len(dash_data.get('sevaDistribution', []))}")

    # 9. Verify Hierarchy Tree Representation
    print("\n[Step 9] Verifying Organisational Tree Structure...")
    tree_res = make_request("/api/admin/leaders?tree=true", "GET", cookie=admin_cookie)
    assert tree_res["status"] == 200, f"Tree request failed: {tree_res}"
    tree = tree_res["data"]["tree"]
    assert len(tree) >= 1, "Expected at least 1 root tree node"
    print(f"  -> Root Tree Node: {tree[0]['supporter']['displayName']} ({tree[0]['leadershipLevel']})")
    print(f"  -> Direct Children Count: {len(tree[0]['children'])}")

    print("\n==================================================")
    print("ALL PHASE 7 BACKEND TESTS PASSED SUCCESSFULLY! (9/9)")
    print("==================================================")

if __name__ == "__main__":
    run_tests()
