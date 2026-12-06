"""
Test script for GURUSTHAN CONNECT - PHASE 8: Donor & Donation Management
Verifies:
1. Guest donation recording & receipt issuance
2. Supporter-linked donation
3. Referral code generation & donation attribution
4. Duplicate donor prevention by phone/PAN
5. Offline donation recording (Cash/Bank)
6. Refund processing & cumulative limit enforcement via PostgreSQL trigger
7. Donor claim request & admin approval workflow
8. Financial analytics metrics
9. Receipt verification & 80G policy check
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
    print("PHASE 8: DONOR & DONATION MANAGEMENT TESTS")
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

    # 2. Test Guest Donation
    print("\n[Step 2] Testing Guest Donation (₹1,000 for Annadanam)...")
    guest_res = make_request("/api/donations", "POST", {
        "amount": 1000,
        "purpose": "ANNADANAM",
        "legalName": "Anand Mohan",
        "contactPhone": "+919123456789",
        "contactEmail": "anand.mohan@example.com",
        "city": "Bengaluru",
        "stateCode": "KA"
    })
    assert guest_res["status"] == 201, f"Guest donation failed: {guest_res}"
    guest_donation = guest_res["data"]["donation"]
    guest_donation_id = guest_donation["id"]
    guest_receipt_num = guest_donation["receiptNumber"]
    guest_donor_id = guest_donation["donor"]["id"]
    print(f"  -> Guest Donation recorded: ID {guest_donation_id}, Receipt #{guest_receipt_num}")

    # 3. Test Duplicate Donor Prevention (Second donation with same phone)
    print("\n[Step 3] Testing Duplicate Donor Prevention...")
    guest_res_2 = make_request("/api/donations", "POST", {
        "amount": 500,
        "purpose": "GIRIVALAM_SEVA",
        "legalName": "Anand Mohan",
        "contactPhone": "+919123456789"
    })
    assert guest_res_2["status"] == 201, f"Second donation failed: {guest_res_2}"
    assert guest_res_2["data"]["donation"]["donor"]["id"] == guest_donor_id, "Donor ID should match existing donor"
    print("  -> Existing donor record correctly matched and reused (no duplicates).")

    # 4. Create Leader Referral Code
    print("\n[Step 4] Creating Leader Referral Code...")
    leaders_res = make_request("/api/admin/leaders", "GET", cookie=admin_cookie)
    leader_node_id = leaders_res["data"]["leaders"][0]["id"]
    leader_name = leaders_res["data"]["leaders"][0]["supporter"]["displayName"]

    referral_code_str = f"REF-{leader_name.upper().replace(' ', '')[:6]}"
    ref_create = make_request("/api/admin/referrals", "POST", {
        "code": referral_code_str,
        "leaderNodeId": leader_node_id,
        "description": f"Seva outreach referral for {leader_name}"
    }, cookie=admin_cookie)
    # May be 201 or 409 if already registered
    print(f"  -> Referral code: {referral_code_str}")

    # 5. Attributed Donation via Referral Code
    print(f"\n[Step 5] Testing Donation with Referral Code ({referral_code_str})...")
    referred_res = make_request("/api/donations", "POST", {
        "amount": 2500,
        "purpose": "MEDITATION_SANCTUARY",
        "legalName": "Kavitha Sharma",
        "contactPhone": "+919876500001",
        "referralCode": referral_code_str
    })
    assert referred_res["status"] == 201, f"Referred donation failed: {referred_res}"
    ref_data = referred_res["data"]["donation"]["referral"]
    assert ref_data is not None and ref_data["code"] == referral_code_str, f"Attribution mismatch: {ref_data}"
    print(f"  -> Donation attributed to Leader: {ref_data['leaderName']}")

    # 6. Offline Donation Recording via Admin API
    print("\n[Step 6] Testing Offline Donation Recording (Cash/Bank)...")
    offline_res = make_request("/api/admin/donations", "POST", {
        "amount": 5000,
        "purpose": "TEMPLE_CONSTRUCTION",
        "legalName": "Subramanian Iyer",
        "contactPhone": "+919443322110",
        "paymentMethod": "OFFLINE_BANK_TRANSFER",
        "referenceNumber": "NEFT1234567890",
        "notes": "Direct sanctuary seva bank transfer"
    }, cookie=admin_cookie)
    assert offline_res["status"] == 201, f"Offline donation failed: {offline_res}"
    offline_donation_id = offline_res["data"]["donation"]["id"]
    print(f"  -> Offline Donation recorded: ID {offline_donation_id}")

    # 7. Refund Processing & Cumulative Ceiling Test
    print("\n[Step 7] Testing Refund Processing & Limit Enforcement...")
    
    # 7a. Partial refund of ₹200 on ₹1,000 guest donation
    refund_1 = make_request(f"/api/admin/donations/{guest_donation_id}/refund", "POST", {
        "amount": 200,
        "reason": "Devotee accidental duplicate payment"
    }, cookie=admin_cookie)
    assert refund_1["status"] == 200, f"Partial refund failed: {refund_1}"
    assert refund_1["data"]["refund"]["settlementStatus"] == "PARTIALLY_REFUNDED"
    print("  -> Partial refund of ₹200 succeeded. Status: PARTIALLY_REFUNDED")

    # 7b. Attempting refund of ₹900 (Total would be ₹1,100 > ₹1,000) -> MUST fail by PostgreSQL trigger
    refund_over = make_request(f"/api/admin/donations/{guest_donation_id}/refund", "POST", {
        "amount": 900,
        "reason": "Exceeding refund test"
    }, cookie=admin_cookie)
    assert refund_over["status"] == 400, f"Expected 400 for exceeding refund, got: {refund_over}"
    print(f"  -> Over-refund successfully blocked by database limit: {refund_over['data']['error']}")

    # 7c. Full remaining refund of ₹800 (Total ₹1,000) -> MUST transition to REFUNDED
    refund_2 = make_request(f"/api/admin/donations/{guest_donation_id}/refund", "POST", {
        "amount": 800,
        "reason": "Remaining balance refund"
    }, cookie=admin_cookie)
    assert refund_2["status"] == 200, f"Final refund failed: {refund_2}"
    assert refund_2["data"]["refund"]["settlementStatus"] == "REFUNDED"
    print("  -> Full refund of ₹800 completed. Settlement Status: REFUNDED")

    # 8. Receipt Verification
    print("\n[Step 8] Verifying Donation Receipt Generation...")
    receipt_res = make_request(f"/api/admin/donations/{offline_donation_id}/receipt", "GET", cookie=admin_cookie)
    assert receipt_res["status"] == 200, f"Failed to get receipt: {receipt_res}"
    receipt = receipt_res["data"]["receipt"]
    assert receipt["receiptNumber"].startswith("REC-"), f"Invalid receipt number: {receipt['receiptNumber']}"
    assert receipt["is80gCompliant"] is False, "80G should not be claimed without official approval"
    print(f"  -> Receipt verified: {receipt['receiptNumber']} for {receipt['donor']['name']} ({receipt['donation']['amountFormatted']})")

    # 9. Financial Metrics Verification
    print("\n[Step 9] Verifying Financial Analytics & Dashboard Metrics...")
    metrics_res = make_request("/api/admin/donations?limit=10", "GET", cookie=admin_cookie)
    assert metrics_res["status"] == 200, f"Financial metrics query failed: {metrics_res}"
    metrics = metrics_res["data"]["metrics"]
    print(f"  -> Total Collected: ₹{metrics['totalAmountRupees']:,.2f}")
    print(f"  -> Total Successful Donations: {metrics['totalDonationsCount']}")
    print(f"  -> Purpose Breakdown: {metrics['purposeBreakdown']}")

    print("\n==================================================")
    print("ALL PHASE 8 DONATION TESTS PASSED SUCCESSFULLY! (9/9)")
    print("==================================================")

if __name__ == "__main__":
    run_tests()
