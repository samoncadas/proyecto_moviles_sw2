from locust import HttpUser, task, between

class AuthUser(HttpUser):
    wait_time = between(1, 3)
    host = "http://localhost:8000"

    def on_start(self):
        self.token = None
        self.register_and_login()

    def register_and_login(self):
        import random
        email = f"test{random.randint(1,99999)}@test.com"

        self.client.post("/api/register", json={
            "name": "Test User",
            "email": email,
            "password": "password123",
        })

        response = self.client.post("/api/login", json={
            "email": email,
            "password": "password123"
        })

        if response.status_code == 200:
            self.token = response.json().get("token")

    def auth_headers(self):
        return {"Authorization": f"Bearer {self.token}"}

    @task(3)
    def login(self):
        self.client.post("/api/login", json={
            "email": "test@test.com",
            "password": "password123"
        })


    @task(1)
    def refresh_token(self):
        if self.token:
            response = self.client.post("/api/refresh", headers=self.auth_headers())
            if response.status_code == 200:
                self.token = response.json().get("token")

    @task(1)
    def forgot_password(self):
        self.client.post("/api/forgot-password", json={
            "email": "test@test.com"
        })