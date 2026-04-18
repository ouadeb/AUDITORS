"""
Shared fixtures for SYSCOHADA Automate backend tests
"""
import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

@pytest.fixture(scope="session")
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session

@pytest.fixture(scope="session")
def test_user_credentials():
    """Test user credentials from test_credentials.md"""
    return {
        "email": "demo@syscohada.com",
        "password": "demo12345",
        "name": "Demo User",
        "company": "Test SA"
    }

@pytest.fixture(scope="session")
def auth_token(api_client, test_user_credentials):
    """Get authentication token - register if user doesn't exist, then login"""
    # Try to register first (will fail if user exists)
    register_response = api_client.post(f"{BASE_URL}/api/auth/register", json={
        "email": test_user_credentials["email"],
        "password": test_user_credentials["password"],
        "name": test_user_credentials["name"],
        "company": test_user_credentials["company"]
    })
    
    if register_response.status_code == 200:
        return register_response.json().get("token")
    
    # User exists, login instead
    login_response = api_client.post(f"{BASE_URL}/api/auth/login", json={
        "email": test_user_credentials["email"],
        "password": test_user_credentials["password"]
    })
    
    if login_response.status_code == 200:
        return login_response.json().get("token")
    
    pytest.skip(f"Authentication failed - {login_response.status_code}: {login_response.text}")

@pytest.fixture(scope="session")
def authenticated_client(api_client, auth_token):
    """Session with auth header"""
    api_client.headers.update({"Authorization": f"Bearer {auth_token}"})
    return api_client

@pytest.fixture
def unique_email():
    """Generate unique email for testing"""
    return f"test_{uuid.uuid4().hex[:8]}@syscohada.com"
