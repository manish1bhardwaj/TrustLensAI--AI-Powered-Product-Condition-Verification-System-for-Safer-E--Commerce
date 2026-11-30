import requests
import glob
import os
import sys
import time

def wait_for_server(url, max_retries=15, delay=1):
    print(f"Waiting for server at {url} to become ready...")
    for i in range(max_retries):
        try:
            r = requests.get(f"{url}/health", timeout=3)
            if r.status_code == 200:
                print("Server is ready and responding!")
                return True
        except Exception:
            pass
        time.sleep(delay)
    return False

def run_tests():
    s = requests.Session()
    BASE = 'http://127.0.0.1:8000'

    if not wait_for_server(BASE):
        print("ERROR: Server did not start within expected time.")
        sys.exit(1)

    print('--- 1. Testing Health Endpoints ---')
    r = s.get(f'{BASE}/health')
    assert r.status_code == 200, f'Health failed: {r.text}'
    print('PASS: /health')

    r_db = s.get(f'{BASE}/health/db')
    assert r_db.status_code == 200, f'DB health failed: {r_db.text}'
    print('PASS: /health/db:', r_db.json()['provider'])

    r_model = s.get(f'{BASE}/health/model')
    assert r_model.status_code == 200, f'Model health failed: {r_model.text}'
    print('PASS: /health/model:', r_model.json()['classes'])

    print('\n--- 2. Testing Auth & Refresh ---')
    email = 'senior_qa_lead@trustlens.ai'
    pwd = 'SecurePassword123!'
    auth_res = s.post(f'{BASE}/auth/login', json={'email': email, 'password': pwd})
    if auth_res.status_code != 200:
        signup_res = s.post(f'{BASE}/auth/signup', json={'name': 'QA Lead', 'email': email, 'password': pwd})
        assert signup_res.status_code == 201, f'Signup failed: {signup_res.text}'
        tokens = signup_res.json()
        print('PASS: /auth/signup')
    else:
        tokens = auth_res.json()
        print('PASS: /auth/login')

    acc_tok = tokens['access_token']
    ref_tok = tokens['refresh_token']
    headers = {'Authorization': f'Bearer {acc_tok}'}

    # Test /auth/me
    me_res = s.get(f'{BASE}/auth/me', headers=headers)
    assert me_res.status_code == 200, f'/auth/me failed: {me_res.text}'
    print('PASS: /auth/me:', me_res.json()['name'])

    # Test /auth/refresh
    ref_res = s.post(f'{BASE}/auth/refresh', json={'refresh_token': ref_tok})
    assert ref_res.status_code == 200, f'/auth/refresh failed: {ref_res.text}'
    new_tokens = ref_res.json()
    assert 'access_token' in new_tokens and 'refresh_token' in new_tokens
    headers = {'Authorization': f'Bearer {new_tokens["access_token"]}'}
    print('PASS: /auth/refresh - New access & refresh tokens issued and validated')

    print('\n--- 3. Testing Upload & Multi-Angle YOLO Analysis ---')
    sample_imgs = glob.glob('uploads/*.jpg')[:2]
    files = [('files', (os.path.basename(p), open(p, 'rb'), 'image/jpeg')) for p in sample_imgs]
    up_res = s.post(f'{BASE}/upload', headers=headers, files=files)
    assert up_res.status_code == 200, f'Upload failed: {up_res.text}'
    uploaded_urls = up_res.json()['image_urls']
    print(f'PASS: Uploaded {len(uploaded_urls)} images')

    # Test /analyze with brand and model hints
    analyze_payload = {
        'image_urls': uploaded_urls,
        'base_price': 79900,
        'brand': 'Apple',
        'model': 'iPhone 13',
        'device_type': 'Smartphones',
        'cosmetic_notes': 'Single display hairline fracture across lower bezel'
    }
    an_res = s.post(f'{BASE}/analyze', headers=headers, json=analyze_payload)
    assert an_res.status_code == 200, f'Analyze failed: {an_res.text}'
    report = an_res.json()
    rep_id = report['id']
    print(f'PASS: /analyze generated Report #{rep_id}')
    print(f'   Severity: {report["severity"]}/10 | Grade: {report.get("grade")} | Recommended: INR {report["recommended_price"]}')
    print(f'   Device Identified: {report.get("device_spec", {}).get("model_name")} ({report.get("device_spec", {}).get("launch_year")}, Age: {report.get("device_spec", {}).get("hardware_age_years")} yrs)')
    print(f'   Authenticity Audit: Domain Conf={report.get("authenticity_audit", {}).get("domain_confidence")}, Moiré={report.get("authenticity_audit", {}).get("moire_score")}, ELA={report.get("authenticity_audit", {}).get("ela_score")}, pHash={report.get("authenticity_audit", {}).get("perceptual_hash")}')
    print(f'   Actuarial Valuation: Mint Baseline=INR {report.get("valuation", {}).get("mint_market_baseline")}, Repair Deductions=INR {report.get("valuation", {}).get("actuarial_deductions", {}).get("c_repair")}, Floor=INR {report.get("valuation", {}).get("actuarial_deductions", {}).get("v_scrap_floor")}')
    
    assert report.get("authenticity_audit", {}).get("passed") is True, "Authenticity audit should pass for valid image"
    assert report.get("device_spec", {}).get("model_name") == "iPhone 13", "Device identification should match iPhone 13"

    for det in report["detections"][:2]:
        print(f'   Sample detection: label={det["label"]}, area_pct={det["area_pct"]}%, image_index={det.get("image_index")}')

    print('\n--- 4. Testing Reports Retrieval & Deletion ---')
    rep_get = s.get(f'{BASE}/report/{rep_id}', headers=headers)
    assert rep_get.status_code == 200, f'Fetch single report failed: {rep_get.text}'
    print(f'PASS: /report/{rep_id} fetched successfully with enriched grade and valuation')

    del_res = s.delete(f'{BASE}/report/{rep_id}', headers=headers)
    assert del_res.status_code == 200, f'Delete report failed: {del_res.text}'
    print(f'PASS: DELETE /report/{rep_id} succeeded: {del_res.json()["message"]}')

    # Confirm deletion
    rep_check = s.get(f'{BASE}/report/{rep_id}', headers=headers)
    assert rep_check.status_code == 404, f'Expected 404 after deletion, got {rep_check.status_code}'
    print('PASS: Confirmed report is deleted (HTTP 404)')

    print('\n=== ALL INTEGRATION TESTS PASSED 100% SUCCESSFULLY! ===')

if __name__ == '__main__':
    run_tests()
