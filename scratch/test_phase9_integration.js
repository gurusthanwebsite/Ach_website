const http = require("http");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

function request(options, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch (e) {
          json = data;
        }
        resolve({ status: res.statusCode, headers: res.headers, body: json });
      });
    });
    req.on("error", reject);
    if (body) {
      req.write(typeof body === "string" ? body : JSON.stringify(body));
    }
    req.end();
  });
}

async function run() {
  console.log("=== STARTING PHASE 9 INTEGRATION TEST ===");

  // 1. Authenticate as Admin via OTP flow
  console.log("\n[1] Authenticating as Admin via Real OTP Flow...");
  const adminUser = await prisma.userAccount.findFirst({
    where: { userRoles: { some: { roleId: "ADMIN" } } },
    include: { userRoles: true, phoneAssociations: true },
  });

  if (!adminUser || !adminUser.phoneAssociations.length) {
    throw new Error("No admin user with verified phone found in database!");
  }
  const adminPhone = adminUser.phoneAssociations[0].phoneE164;
  console.log(`Found Admin User: ID=${adminUser.id}, Phone=${adminPhone}`);

  // Clear rate limits for clean test run
  await prisma.rateLimitBucket.deleteMany({
    where: { bucketKey: { contains: adminPhone } },
  });

  // Request OTP
  const otpReqRes = await request(
    {
      hostname: "localhost",
      port: 3000,
      path: "/api/auth/otp/request",
      method: "POST",
      headers: { "Content-Type": "application/json" },
    },
    { phone: adminPhone }
  );

  if (otpReqRes.status !== 200 || !otpReqRes.body.success) {
    throw new Error(`OTP Request failed: ${JSON.stringify(otpReqRes.body)}`);
  }
  const { sessionFlowId, devOtp } = otpReqRes.body;
  console.log(`✓ OTP dispatched: sessionFlowId=${sessionFlowId}, devOtp=${devOtp}`);

  // Verify OTP
  const otpVerifyRes = await request(
    {
      hostname: "localhost",
      port: 3000,
      path: "/api/auth/otp/verify",
      method: "POST",
      headers: { "Content-Type": "application/json" },
    },
    { sessionFlowId, phoneE164: adminPhone, otp: devOtp }
  );

  if (otpVerifyRes.status !== 200 || !otpVerifyRes.body.success) {
    throw new Error(`OTP Verify failed: ${JSON.stringify(otpVerifyRes.body)}`);
  }

  // Extract session cookie
  const rawCookies = otpVerifyRes.headers["set-cookie"] || [];
  const sessionCookieHeader = rawCookies.find((c) => c.startsWith("gurusthan_session="));
  if (!sessionCookieHeader) {
    throw new Error(`Session cookie not returned in headers: ${JSON.stringify(rawCookies)}`);
  }
  const authCookie = sessionCookieHeader.split(";")[0];
  console.log("✓ Admin session active with cookie:", authCookie.slice(0, 35) + "...");

  // 2. Test Security: Unauthorized access to Admin Events API
  console.log("\n[2] Testing Security & Authorization...");
  const unauthRes = await request({
    hostname: "localhost",
    port: 3000,
    path: "/api/admin/events",
    method: "GET",
  });
  if (unauthRes.status === 401) {
    console.log("✓ Unauthorized access blocked with 401:", unauthRes.body);
  } else {
    throw new Error(`Expected 401 Unauthorized, got ${unauthRes.status}`);
  }

  // 3. Module 1: Admin Create Event
  console.log("\n[3] Testing Module 1: Admin Create Event...");
  const startDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const endDate = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000);
  const regDeadline = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000);

  const eventPayload = {
    title: "Maha Shivaratri Deepam & Girivalam 2026",
    description: "Sacred night of meditation, temple annadanam, and 14km Arunachala circumambulation.",
    category: "GIRIVALAM",
    venue: "Sri Arunachaleswarar Sanctuary & Pradakshina Path",
    address: "Girivalam Road, Tiruvannamalai, Tamil Nadu 606603",
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    registrationDeadline: regDeadline.toISOString(),
    capacity: 3, // Set low to test capacity limits & auto-waitlisting!
    isPublic: true,
    status: "PUBLISHED",
    schedule: [
      { time: "05:00 AM", title: "Sankalpa & Morning Meditation", location: "Sanctuary Pyramid Hall" },
      { time: "12:00 PM", title: "Annadanam Seva Preparation", location: "Community Kitchen" },
      { time: "06:00 PM", title: "Deepam Darshan & Girivalam Procession", location: "Girivalam Pathway" },
    ],
  };

  const createEventRes = await request(
    {
      hostname: "localhost",
      port: 3000,
      path: "/api/events",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: authCookie,
      },
    },
    eventPayload
  );

  if (createEventRes.status !== 201 || !createEventRes.body.success) {
    throw new Error(`Failed to create event: ${JSON.stringify(createEventRes.body)}`);
  }
  const createdEvent = createEventRes.body.event;
  console.log(`✓ Event created successfully: ID=${createdEvent.id}, Slug=${createdEvent.slug}, Capacity=${createdEvent.capacity}`);

  // 4. Module 2: Public Event Listing & Details
  console.log("\n[4] Testing Module 2: Public Event Listing & Detail...");
  const publicListRes = await request({
    hostname: "localhost",
    port: 3000,
    path: "/api/events",
    method: "GET",
  });
  if (publicListRes.status !== 200 || !publicListRes.body.events.find((e) => e.id === createdEvent.id)) {
    throw new Error(`Created event not found in public events listing: ${JSON.stringify(publicListRes.body)}`);
  }
  console.log(`✓ Public events listing returned ${publicListRes.body.events.length} event(s). Spot check verified.`);

  const publicDetailRes = await request({
    hostname: "localhost",
    port: 3000,
    path: `/api/events/${createdEvent.slug}`,
    method: "GET",
  });
  if (publicDetailRes.status !== 200 || publicDetailRes.body.event.slug !== createdEvent.slug) {
    throw new Error(`Failed to fetch public event detail by slug: ${JSON.stringify(publicDetailRes.body)}`);
  }
  console.log(`✓ Public event detail verified: spotsRemaining=${publicDetailRes.body.event.spotsRemaining}`);

  // 5. Module 2: Public Event Registration & Duplicate Invariant
  console.log("\n[5] Testing Module 2: Registration, Unique ID, and Duplicate Protection...");
  const reg1Res = await request(
    {
      hostname: "localhost",
      port: 3000,
      path: `/api/events/${createdEvent.slug}/register`,
      method: "POST",
      headers: { "Content-Type": "application/json" },
    },
    {
      participantName: "Ramesh Sharma",
      contactPhone: "+919876500001",
      contactEmail: "ramesh@example.com",
      city: "Tiruvannamalai",
      specialNeedsNotes: "Bringing 2 family members for darshan",
    }
  );

  if ((reg1Res.status !== 200 && reg1Res.status !== 201) || !reg1Res.body.success) {
    throw new Error(`Registration 1 failed: ${JSON.stringify(reg1Res.body)}`);
  }
  const reg1 = reg1Res.body.registration;
  console.log(`✓ Registration 1 created: RegNo=${reg1.registrationNumber}, Status=${reg1.status}`);

  // Duplicate phone check
  const dupRegRes = await request(
    {
      hostname: "localhost",
      port: 3000,
      path: `/api/events/${createdEvent.slug}/register`,
      method: "POST",
      headers: { "Content-Type": "application/json" },
    },
    {
      participantName: "Ramesh Sharma Duplicate",
      contactPhone: "+919876500001",
      contactEmail: "ramesh.dup@example.com",
    }
  );

  if (dupRegRes.status === 409) {
    console.log(`✓ Duplicate registration correctly rejected with 409 Conflict: ${dupRegRes.body.error}`);
  } else {
    throw new Error(`Expected 409 Conflict for duplicate phone, got ${dupRegRes.status}: ${JSON.stringify(dupRegRes.body)}`);
  }

  // 6. Test Auto-Waitlisting on Capacity Exhaustion
  console.log("\n[6] Testing Auto-Waitlisting on Capacity Limit (Capacity = 3)...");
  // Fill spots up to capacity
  const reg2Res = await request(
    {
      hostname: "localhost",
      port: 3000,
      path: `/api/events/${createdEvent.slug}/register`,
      method: "POST",
      headers: { "Content-Type": "application/json" },
    },
    { participantName: "Priya Sundaram", contactPhone: "+919876500002", city: "Bengaluru" }
  );
  const reg3Res = await request(
    {
      hostname: "localhost",
      port: 3000,
      path: `/api/events/${createdEvent.slug}/register`,
      method: "POST",
      headers: { "Content-Type": "application/json" },
    },
    { participantName: "Karthik Subramanian", contactPhone: "+919876500003", city: "Chennai" }
  );

  if (reg2Res.body.registration.status !== "CONFIRMED" || reg3Res.body.registration.status !== "CONFIRMED") {
    throw new Error("Registration 2 or 3 failed to confirm within capacity limit!");
  }
  console.log("✓ Registrations 2 and 3 confirmed. Capacity 3/3 reached.");

  // 4th registration must be auto-WAITLISTED
  const reg4Res = await request(
    {
      hostname: "localhost",
      port: 3000,
      path: `/api/events/${createdEvent.slug}/register`,
      method: "POST",
      headers: { "Content-Type": "application/json" },
    },
    { participantName: "Anand Venkatesh", contactPhone: "+919876500004", city: "Madurai" }
  );

  if ((reg4Res.status === 200 || reg4Res.status === 201) && reg4Res.body.registration.status === "WAITLISTED") {
    console.log(`✓ Capacity exceeded: Registration 4 automatically set to WAITLISTED (RegNo: ${reg4Res.body.registration.registrationNumber})`);
  } else {
    throw new Error(`Expected WAITLISTED for registration 4, got status: ${reg4Res.body.registration?.status}`);
  }

  // 7. Module 3: Volunteer Management
  console.log("\n[7] Testing Module 3: Volunteer Registration, Assignment & Check-In...");
  const leaderNode = await prisma.leaderNetworkNode.findFirst({ where: { status: "ACTIVE" } });

  const volunteerRes = await request(
    {
      hostname: "localhost",
      port: 3000,
      path: "/api/admin/events/volunteers",
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: authCookie },
    },
    {
      eventId: createdEvent.id,
      volunteerName: "Sundaramurthy Volunteer",
      contactPhone: "+919876500099",
      contactEmail: "sundar.seva@example.com",
      sevaArea: "Annadanam Seva",
      roleResponsibility: "Distributing prasadam packets to pilgrims",
      assignedLeaderId: leaderNode ? leaderNode.id : null,
      availabilitySchedule: "Full day (6:00 AM - 10:00 PM)",
    }
  );

  if (volunteerRes.status !== 201 || !volunteerRes.body.success) {
    throw new Error(`Failed to enroll volunteer: ${JSON.stringify(volunteerRes.body)}`);
  }
  const volunteer = volunteerRes.body.volunteer;
  console.log(`✓ Volunteer enrolled: ID=${volunteer.id}, Status=${volunteer.status}, Area=${volunteer.sevaArea}`);

  // Test volunteer check-in
  const checkinRes = await request(
    {
      hostname: "localhost",
      port: 3000,
      path: `/api/admin/events/volunteers/${volunteer.id}`,
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: authCookie },
    },
    { status: "CHECKED_IN" }
  );

  if (checkinRes.status !== 200 || checkinRes.body.volunteer.status !== "CHECKED_IN" || !checkinRes.body.volunteer.checkedInAt) {
    throw new Error(`Volunteer check-in failed: ${JSON.stringify(checkinRes.body)}`);
  }
  console.log(`✓ Volunteer check-in verified with timestamp: ${checkinRes.body.volunteer.checkedInAt}`);

  // 8. Module 4: Seva Task Coordination & Checklists
  console.log("\n[8] Testing Module 4: Seva Task Creation & Interactive Checklist...");
  const taskRes = await request(
    {
      hostname: "localhost",
      port: 3000,
      path: "/api/admin/events/seva-tasks",
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: authCookie },
    },
    {
      eventId: createdEvent.id,
      title: "Annadanam Kitchen Preparation & Hygiene Check",
      description: "Setup cooking vessels, verify grain stock, sanitize serving counters.",
      sevaCategory: "Kitchen & Annadanam",
      priority: "HIGH",
      assignedLeaderId: leaderNode ? leaderNode.id : null,
      assignedVolunteerId: volunteer.id,
      dueDate: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString(),
      checklists: [
        { id: "1", task: "Inspect grain store and cooking ghee quality", isCompleted: true },
        { id: "2", task: "Clean and sanitize the 200-litre cauldrons", isCompleted: false },
        { id: "3", task: "Arrange eco-friendly areca leaf serving plates", isCompleted: false },
      ],
    }
  );

  if (taskRes.status !== 201 || !taskRes.body.success) {
    throw new Error(`Failed to create seva task: ${JSON.stringify(taskRes.body)}`);
  }
  const task = taskRes.body.task;
  console.log(`✓ Seva task created: ID=${task.id}, Title="${task.title}", Status=${task.status}`);

  // Update checklist and task completion
  const updatedChecklists = [
    { id: "1", task: "Inspect grain store and cooking ghee quality", isCompleted: true },
    { id: "2", task: "Clean and sanitize the 200-litre cauldrons", isCompleted: true },
    { id: "3", task: "Arrange eco-friendly areca leaf serving plates", isCompleted: true },
  ];
  const completeTaskRes = await request(
    {
      hostname: "localhost",
      port: 3000,
      path: `/api/admin/events/seva-tasks/${task.id}`,
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: authCookie },
    },
    { status: "COMPLETED", checklists: updatedChecklists }
  );

  if (completeTaskRes.status !== 200 || completeTaskRes.body.task.status !== "COMPLETED") {
    throw new Error(`Failed to complete seva task: ${JSON.stringify(completeTaskRes.body)}`);
  }
  console.log(`✓ Seva task updated to COMPLETED with all checklist items checked.`);

  // 9. Module 2: Registration Cancellation
  console.log("\n[9] Testing Registration Cancellation & Notification Trigger...");
  const cancelRes = await request(
    {
      hostname: "localhost",
      port: 3000,
      path: `/api/events/registrations/${reg1.registrationNumber}/cancel`,
      method: "POST",
      headers: { "Content-Type": "application/json" },
    },
    { phone: "+919876500001", reason: "Family health emergency" }
  );

  if (cancelRes.status !== 200 || !cancelRes.body.success) {
    throw new Error(`Failed to cancel registration: ${JSON.stringify(cancelRes.body)}`);
  }
  console.log(`✓ Registration cancelled successfully: Status=${cancelRes.body.registration.status}`);

  // 10. Module 7: Notification Simulation Verification
  console.log("\n[10] Verifying Simulated Notification Logs...");
  const notifLogs = await prisma.eventNotificationLog.findMany({
    where: { eventId: createdEvent.id },
    orderBy: { dispatchedAt: "desc" },
  });
  console.log(`✓ Found ${notifLogs.length} simulated notification log(s) for event.`);
  for (const n of notifLogs) {
    console.log(`   - [${n.channel}] to ${n.recipient}: "${n.templateId}" (${n.simulationNotice})`);
    if (!n.simulationNotice || !n.simulationNotice.toUpperCase().includes("SIMULAT")) {
      throw new Error(`Notification log ${n.id} is missing simulation disclaimer! Strict boundary violated.`);
    }
  }

  // 11. Module 6: Financial Integrity & RESTRICT Constraint Protection
  console.log("\n[11] Verifying Financial Attribution and Deletion RESTRICT Protection...");
  const donation = await prisma.donation.findFirst({
    where: { settlementStatus: "SETTLED" },
  });

  if (donation) {
    await prisma.donation.update({
      where: { id: donation.id },
      data: { eventId: createdEvent.id },
    });
    console.log(`✓ Attributed existing donation ${donation.id} to event ${createdEvent.id}.`);
  }

  // Verify Admin Event Stats calculates donation stats
  const statsRes = await request({
    hostname: "localhost",
    port: 3000,
    path: "/api/admin/events/stats",
    method: "GET",
    headers: { Cookie: authCookie },
  });
  if (statsRes.status !== 200 || !statsRes.body.success) {
    throw new Error(`Failed to fetch admin event stats: ${JSON.stringify(statsRes.body)}`);
  }
  const s = statsRes.body.stats;
  console.log(`✓ Admin Event Stats verified: totalEvents=${s.events.total}, totalRegistrations=${s.registrations.total}, totalDonationsPaisa=${s.financials.totalAttributedDonationsPaisa}`);

  // Attempt to physically DELETE event with related records -> MUST FAIL WITH 400/409 Due to RESTRICT
  console.log("\n[12] Testing ON DELETE RESTRICT foreign key protection...");
  const deleteRes = await request({
    hostname: "localhost",
    port: 3000,
    path: `/api/events/${createdEvent.id}`,
    method: "DELETE",
    headers: { Cookie: authCookie },
  });

  if (deleteRes.status === 400 || deleteRes.status === 409) {
    console.log(`✓ Physical deletion correctly rejected due to RESTRICT protection: ${deleteRes.body.error}`);
  } else {
    throw new Error(`Expected physical delete to be rejected, but got status ${deleteRes.status}: ${JSON.stringify(deleteRes.body)}`);
  }

  console.log("\n========================================================");
  console.log("🎉 ALL PHASE 9 INTEGRATION TESTS PASSED SUCCESSFULLY! 🎉");
  console.log("========================================================");
}

run()
  .catch((err) => {
    console.error("\n❌ TEST FAILED:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
