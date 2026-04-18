"""
SYSCOHADA Automate Backend API Tests
Tests: Auth, Accounts, Journal, Grand-Livre, Balance, États Financiers, Dashboard, Assistant IA
"""
import pytest
import requests
import os
import uuid
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')


# ==================== AUTH TESTS ====================
class TestAuth:
    """Authentication endpoint tests - /api/auth/*"""
    
    def test_register_new_user(self, api_client, unique_email):
        """POST /api/auth/register - création de compte, retourne token + user"""
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": "testpass123",
            "name": "Test User",
            "company": "Test Company"
        })
        
        assert response.status_code == 200, f"Register failed: {response.text}"
        data = response.json()
        
        # Validate response structure
        assert "token" in data, "Response should contain token"
        assert "user" in data, "Response should contain user"
        assert isinstance(data["token"], str) and len(data["token"]) > 0
        
        # Validate user data
        user = data["user"]
        assert user["email"] == unique_email.lower()
        assert user["name"] == "Test User"
        assert "id" in user
        print(f"✓ Register successful for {unique_email}")
    
    def test_register_duplicate_email_fails(self, api_client, test_user_credentials, auth_token):
        """POST /api/auth/register - doit échouer si email déjà utilisé"""
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "email": test_user_credentials["email"],
            "password": "anypassword",
            "name": "Another User"
        })
        
        assert response.status_code == 400, f"Should fail with 400, got {response.status_code}"
        data = response.json()
        assert "detail" in data
        assert "déjà utilisé" in data["detail"].lower() or "email" in data["detail"].lower()
        print("✓ Duplicate email registration correctly rejected")
    
    def test_login_success(self, api_client, test_user_credentials, auth_token):
        """POST /api/auth/login - connexion, retourne token + user"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": test_user_credentials["email"],
            "password": test_user_credentials["password"]
        })
        
        assert response.status_code == 200, f"Login failed: {response.text}"
        data = response.json()
        
        assert "token" in data
        assert "user" in data
        assert data["user"]["email"] == test_user_credentials["email"].lower()
        print(f"✓ Login successful for {test_user_credentials['email']}")
    
    def test_login_wrong_password_fails(self, api_client, test_user_credentials, auth_token):
        """POST /api/auth/login - doit échouer avec mauvais mot de passe"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": test_user_credentials["email"],
            "password": "wrongpassword123"
        })
        
        assert response.status_code == 401, f"Should fail with 401, got {response.status_code}"
        data = response.json()
        assert "detail" in data
        print("✓ Wrong password correctly rejected")
    
    def test_get_current_user(self, authenticated_client):
        """GET /api/auth/me - récupère user connecté avec Bearer token"""
        response = authenticated_client.get(f"{BASE_URL}/api/auth/me")
        
        assert response.status_code == 200, f"Get me failed: {response.text}"
        data = response.json()
        
        assert "id" in data
        assert "email" in data
        assert "name" in data
        print(f"✓ Get current user successful: {data['email']}")
    
    def test_get_me_without_token_fails(self, api_client):
        """GET /api/auth/me - should fail without token"""
        # Create a new session without auth header
        session = requests.Session()
        session.headers.update({"Content-Type": "application/json"})
        
        response = session.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 401, f"Should fail with 401, got {response.status_code}"
        print("✓ Unauthenticated request correctly rejected")


# ==================== ACCOUNTS TESTS ====================
class TestAccounts:
    """Plan comptable SYSCOHADA tests - /api/accounts"""
    
    def test_list_all_accounts(self, api_client):
        """GET /api/accounts - retourne les comptes SYSCOHADA (98 comptes)"""
        response = api_client.get(f"{BASE_URL}/api/accounts")
        
        assert response.status_code == 200, f"List accounts failed: {response.text}"
        data = response.json()
        
        assert isinstance(data, list)
        assert len(data) >= 90, f"Expected at least 90 accounts, got {len(data)}"
        
        # Validate account structure
        account = data[0]
        assert "numero" in account
        assert "libelle" in account
        assert "classe" in account
        assert "type" in account
        print(f"✓ Listed {len(data)} SYSCOHADA accounts")
    
    def test_filter_accounts_by_classe(self, api_client):
        """GET /api/accounts?classe=6 - filtre par classe"""
        response = api_client.get(f"{BASE_URL}/api/accounts?classe=6")
        
        assert response.status_code == 200
        data = response.json()
        
        assert isinstance(data, list)
        assert len(data) > 0, "Should have class 6 accounts"
        
        # All accounts should be class 6
        for account in data:
            assert account["classe"] == 6, f"Account {account['numero']} is not class 6"
        print(f"✓ Filtered {len(data)} class 6 accounts (charges)")
    
    def test_search_accounts_by_text(self, api_client):
        """GET /api/accounts?q=client - recherche textuelle"""
        response = api_client.get(f"{BASE_URL}/api/accounts?q=client")
        
        assert response.status_code == 200
        data = response.json()
        
        assert isinstance(data, list)
        assert len(data) > 0, "Should find accounts with 'client'"
        
        # All accounts should contain 'client' in numero or libelle
        for account in data:
            found = "client" in account["numero"].lower() or "client" in account["libelle"].lower()
            assert found, f"Account {account['numero']} doesn't match 'client'"
        print(f"✓ Found {len(data)} accounts matching 'client'")


# ==================== JOURNAL TESTS ====================
class TestJournal:
    """Journal entries tests - /api/journal"""
    
    @pytest.fixture
    def balanced_entry_payload(self):
        """Sample balanced journal entry: Achat marchandises avec TVA"""
        return {
            "date": "2026-01-15",
            "piece": "FA-001",
            "libelle": "Achat marchandises fournisseur X",
            "lines": [
                {"compte": "601", "debit": 850000, "credit": 0},  # Achats marchandises
                {"compte": "4452", "debit": 153000, "credit": 0},  # TVA récupérable
                {"compte": "401", "debit": 0, "credit": 1003000}   # Fournisseurs
            ]
        }
    
    @pytest.fixture
    def unbalanced_entry_payload(self):
        """Unbalanced entry for testing validation"""
        return {
            "date": "2026-01-15",
            "piece": "FA-002",
            "libelle": "Écriture non équilibrée",
            "lines": [
                {"compte": "601", "debit": 100000, "credit": 0},
                {"compte": "401", "debit": 0, "credit": 50000}  # Not balanced!
            ]
        }
    
    def test_create_balanced_entry(self, authenticated_client, balanced_entry_payload):
        """POST /api/journal - créer écriture équilibrée"""
        response = authenticated_client.post(f"{BASE_URL}/api/journal", json=balanced_entry_payload)
        
        assert response.status_code == 200, f"Create entry failed: {response.text}"
        data = response.json()
        
        # Validate response structure
        assert "id" in data
        assert data["date"] == balanced_entry_payload["date"]
        assert data["piece"] == balanced_entry_payload["piece"]
        assert data["libelle"] == balanced_entry_payload["libelle"]
        assert data["total_debit"] == 1003000
        assert data["total_credit"] == 1003000
        assert len(data["lines"]) == 3
        
        # Store entry ID for later tests
        TestJournal.created_entry_id = data["id"]
        print(f"✓ Created balanced entry: {data['id']}")
    
    def test_create_unbalanced_entry_fails(self, authenticated_client, unbalanced_entry_payload):
        """POST /api/journal - doit rejeter écriture non équilibrée avec erreur 400"""
        response = authenticated_client.post(f"{BASE_URL}/api/journal", json=unbalanced_entry_payload)
        
        assert response.status_code == 400, f"Should fail with 400, got {response.status_code}"
        data = response.json()
        assert "detail" in data
        assert "équilibré" in data["detail"].lower() or "non équilibrée" in data["detail"].lower()
        print("✓ Unbalanced entry correctly rejected")
    
    def test_list_user_entries(self, authenticated_client):
        """GET /api/journal - liste les écritures de l'utilisateur connecté"""
        response = authenticated_client.get(f"{BASE_URL}/api/journal")
        
        assert response.status_code == 200, f"List entries failed: {response.text}"
        data = response.json()
        
        assert isinstance(data, list)
        print(f"✓ Listed {len(data)} journal entries")
        
        # Verify entries have correct structure
        if len(data) > 0:
            entry = data[0]
            assert "id" in entry
            assert "date" in entry
            assert "piece" in entry
            assert "libelle" in entry
            assert "lines" in entry
            assert "total_debit" in entry
            assert "total_credit" in entry
    
    def test_delete_entry(self, authenticated_client, balanced_entry_payload):
        """DELETE /api/journal/{id} - supprime une écriture"""
        # First create an entry to delete
        create_response = authenticated_client.post(f"{BASE_URL}/api/journal", json={
            "date": "2026-01-16",
            "piece": "TEST-DEL",
            "libelle": "Entry to delete",
            "lines": [
                {"compte": "571", "debit": 10000, "credit": 0},
                {"compte": "411", "debit": 0, "credit": 10000}
            ]
        })
        assert create_response.status_code == 200
        entry_id = create_response.json()["id"]
        
        # Delete the entry
        delete_response = authenticated_client.delete(f"{BASE_URL}/api/journal/{entry_id}")
        assert delete_response.status_code == 200, f"Delete failed: {delete_response.text}"
        
        # Verify deletion - entry should not appear in list
        list_response = authenticated_client.get(f"{BASE_URL}/api/journal")
        entries = list_response.json()
        entry_ids = [e["id"] for e in entries]
        assert entry_id not in entry_ids, "Deleted entry should not appear in list"
        print(f"✓ Deleted entry {entry_id}")
    
    def test_delete_nonexistent_entry_fails(self, authenticated_client):
        """DELETE /api/journal/{id} - should fail for non-existent entry"""
        fake_id = str(uuid.uuid4())
        response = authenticated_client.delete(f"{BASE_URL}/api/journal/{fake_id}")
        
        assert response.status_code == 404, f"Should fail with 404, got {response.status_code}"
        print("✓ Delete non-existent entry correctly returns 404")


# ==================== GRAND LIVRE TESTS ====================
class TestGrandLivre:
    """Grand livre tests - /api/grand-livre/{compte}"""
    
    def test_grand_livre_for_account(self, authenticated_client):
        """GET /api/grand-livre/{compte} - retourne mouvements et solde d'un compte"""
        # First ensure we have some entries
        authenticated_client.post(f"{BASE_URL}/api/journal", json={
            "date": "2026-01-17",
            "piece": "GL-TEST",
            "libelle": "Test grand livre",
            "lines": [
                {"compte": "521", "debit": 500000, "credit": 0},  # Banque
                {"compte": "411", "debit": 0, "credit": 500000}   # Clients
            ]
        })
        
        # Get grand livre for account 521 (Banques)
        response = authenticated_client.get(f"{BASE_URL}/api/grand-livre/521")
        
        assert response.status_code == 200, f"Grand livre failed: {response.text}"
        data = response.json()
        
        # Validate structure
        assert "compte" in data
        assert data["compte"] == "521"
        assert "libelle" in data
        assert "lines" in data
        assert "total_debit" in data
        assert "total_credit" in data
        assert "solde" in data
        
        # Solde should be total_debit - total_credit
        expected_solde = round(data["total_debit"] - data["total_credit"], 2)
        assert data["solde"] == expected_solde
        print(f"✓ Grand livre for 521: solde = {data['solde']}")


# ==================== BALANCE TESTS ====================
class TestBalance:
    """Balance générale tests - /api/balance"""
    
    def test_balance_generale(self, authenticated_client):
        """GET /api/balance - balance générale avec totaux équilibrés"""
        response = authenticated_client.get(f"{BASE_URL}/api/balance")
        
        assert response.status_code == 200, f"Balance failed: {response.text}"
        data = response.json()
        
        # Validate structure
        assert "rows" in data
        assert "total_debit" in data
        assert "total_credit" in data
        
        # Totals should be equal (balanced)
        assert data["total_debit"] == data["total_credit"], \
            f"Balance not balanced: D={data['total_debit']} C={data['total_credit']}"
        
        # Validate row structure
        if len(data["rows"]) > 0:
            row = data["rows"][0]
            assert "compte" in row
            assert "libelle" in row
            assert "debit" in row
            assert "credit" in row
            assert "solde_debiteur" in row
            assert "solde_crediteur" in row
        
        print(f"✓ Balance générale: {len(data['rows'])} comptes, total={data['total_debit']}")


# ==================== ÉTATS FINANCIERS TESTS ====================
class TestEtatsFinanciers:
    """États financiers tests - /api/etats-financiers"""
    
    def test_etats_financiers(self, authenticated_client):
        """GET /api/etats-financiers - bilan + compte de résultat calculés"""
        response = authenticated_client.get(f"{BASE_URL}/api/etats-financiers")
        
        assert response.status_code == 200, f"États financiers failed: {response.text}"
        data = response.json()
        
        # Validate bilan structure
        assert "bilan" in data
        bilan = data["bilan"]
        assert "actif" in bilan
        assert "passif" in bilan
        assert "total_actif" in bilan
        assert "total_passif" in bilan
        
        # Validate compte de résultat structure
        assert "compte_resultat" in data
        cr = data["compte_resultat"]
        assert "charges" in cr
        assert "produits" in cr
        assert "total_charges" in cr
        assert "total_produits" in cr
        assert "resultat_net" in cr
        
        # Résultat = produits - charges
        expected_resultat = round(cr["total_produits"] - cr["total_charges"], 2)
        assert cr["resultat_net"] == expected_resultat
        
        print(f"✓ États financiers: Actif={bilan['total_actif']}, Passif={bilan['total_passif']}, Résultat={cr['resultat_net']}")


# ==================== DASHBOARD TESTS ====================
class TestDashboard:
    """Dashboard tests - /api/dashboard"""
    
    def test_dashboard_stats(self, authenticated_client):
        """GET /api/dashboard - stats agrégées (nb_entries, charges, produits, resultat)"""
        response = authenticated_client.get(f"{BASE_URL}/api/dashboard")
        
        assert response.status_code == 200, f"Dashboard failed: {response.text}"
        data = response.json()
        
        # Validate required fields
        assert "nb_entries" in data
        assert "charges_total" in data
        assert "produits_total" in data
        assert "resultat" in data
        
        # Résultat should be produits - charges
        expected_resultat = round(data["produits_total"] - data["charges_total"], 2)
        assert data["resultat"] == expected_resultat
        
        # Optional fields
        assert "recent_entries" in data
        assert "monthly" in data
        
        print(f"✓ Dashboard: {data['nb_entries']} entries, charges={data['charges_total']}, produits={data['produits_total']}, résultat={data['resultat']}")


# ==================== ASSISTANT IA TESTS ====================
class TestAssistantIA:
    """Assistant IA (Claude Sonnet 4.5) tests - /api/assistant/*"""
    
    def test_assistant_chat(self, authenticated_client):
        """POST /api/assistant/chat - Claude Sonnet 4.5 répond en français sur SYSCOHADA"""
        session_id = f"test-{uuid.uuid4().hex[:8]}"
        
        response = authenticated_client.post(f"{BASE_URL}/api/assistant/chat", json={
            "session_id": session_id,
            "message": "Quelle est la différence entre le compte 601 et le compte 602 dans le SYSCOHADA?"
        })
        
        assert response.status_code == 200, f"Assistant chat failed: {response.text}"
        data = response.json()
        
        # Validate response structure
        assert "id" in data
        assert "session_id" in data
        assert data["session_id"] == session_id
        assert "role" in data
        assert data["role"] == "assistant"
        assert "content" in data
        assert len(data["content"]) > 0, "Response should not be empty"
        assert "created_at" in data
        
        # Store session_id for history test
        TestAssistantIA.test_session_id = session_id
        print(f"✓ Assistant responded: {data['content'][:100]}...")
    
    def test_assistant_history(self, authenticated_client):
        """GET /api/assistant/history/{session_id} - récupère historique chat"""
        # Use session from previous test or create new one
        session_id = getattr(TestAssistantIA, 'test_session_id', None)
        
        if not session_id:
            # Create a new chat first
            session_id = f"history-test-{uuid.uuid4().hex[:8]}"
            authenticated_client.post(f"{BASE_URL}/api/assistant/chat", json={
                "session_id": session_id,
                "message": "Bonjour, qu'est-ce que le SYSCOHADA?"
            })
            time.sleep(2)  # Wait for AI response
        
        response = authenticated_client.get(f"{BASE_URL}/api/assistant/history/{session_id}")
        
        assert response.status_code == 200, f"History failed: {response.text}"
        data = response.json()
        
        assert isinstance(data, list)
        # Should have at least user message and assistant response
        assert len(data) >= 2, f"Expected at least 2 messages, got {len(data)}"
        
        # Validate message structure
        for msg in data:
            assert "id" in msg
            assert "session_id" in msg
            assert "role" in msg
            assert msg["role"] in ["user", "assistant"]
            assert "content" in msg
            assert "created_at" in msg
        
        print(f"✓ Retrieved {len(data)} messages from history")


# ==================== CLEANUP ====================
class TestCleanup:
    """Cleanup test data"""
    
    def test_cleanup_test_entries(self, authenticated_client):
        """Clean up test journal entries"""
        # Get all entries
        response = authenticated_client.get(f"{BASE_URL}/api/journal")
        if response.status_code == 200:
            entries = response.json()
            # Delete entries with test pieces
            test_pieces = ["FA-001", "GL-TEST", "TEST-DEL"]
            for entry in entries:
                if entry.get("piece") in test_pieces:
                    authenticated_client.delete(f"{BASE_URL}/api/journal/{entry['id']}")
        print("✓ Cleanup completed")
