from locust import HttpUser, task, between
import random

SERVICE_TOKEN = "miclave123"

class GroupsUser(HttpUser):
    wait_time = between(1, 3)
    host = "http://127.0.0.1:8001"

    def on_start(self):
        self.group_id = None
        self.user_id = 1
        self.create_test_group()

    def auth_headers(self):
        return {
            "Authorization": SERVICE_TOKEN,
            "Content-Type": "application/json"
        }

    def create_test_group(self):
        response = self.client.post(
            "/api/groups/create/",
            json={
                "name": f"Grupo prueba {random.randint(1,9999)}",
                "user_id": self.user_id
            },
            headers=self.auth_headers()
        )

        if response.status_code == 201:
            self.group_id = response.json()["group"]["id"]

    # -------- TASKS --------

    @task(4)
    def list_groups(self):
        self.client.get(
            f"/api/groups/?user_id={self.user_id}",
            headers=self.auth_headers()
        )

    @task(3)
    def get_group(self):
        if self.group_id:
            self.client.get(
                f"/api/groups/{self.group_id}/?user_id={self.user_id}",
                headers=self.auth_headers()
            )

    @task(2)
    def create_group(self):
        self.client.post(
            "/api/groups/create/",
            json={
                "name": f"Nuevo grupo {random.randint(1,9999)}",
                "user_id": self.user_id
            },
            headers=self.auth_headers()
        )

    @task(1)
    def update_group(self):
        if self.group_id:
            self.client.put(
                f"/api/groups/{self.group_id}/update/",
                json={
                    "name": "Grupo actualizado",
                    "user_id": self.user_id
                },
                headers=self.auth_headers()
            )

    @task(1)
    def delete_group(self):
        if self.group_id:
            self.client.delete(
                f"/api/groups/{self.group_id}/delete/",
                json={
                    "user_id": self.user_id
                },
                headers=self.auth_headers()
            )