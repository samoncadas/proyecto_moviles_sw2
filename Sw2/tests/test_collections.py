from locust import HttpUser, task, between
import random

SERVICE_TOKEN = "miclave123"

class CollectionsUser(HttpUser):
    wait_time = between(1, 3)
    host = "http://127.0.0.1:3000"

    def on_start(self):
        self.collection_id = None
        self.user_id = 1
        self.create_test_collection()

    def auth_headers(self):
        return {
            "Authorization": SERVICE_TOKEN,
            "Content-Type": "application/json"
        }

    def create_test_collection(self):
        response = self.client.post(
            "/api/collections/",
            json={
                "name": f"Colección prueba {random.randint(1,9999)}",
                "user_id": self.user_id
            },
            headers=self.auth_headers()
        )

        if response.status_code == 201:
            self.collection_id = response.json()["collection"]["id"]

    # -------- TASKS --------

    @task(4)
    def list_collections(self):
        self.client.get(
            f"/api/collections/?user_id={self.user_id}",
            headers=self.auth_headers()
        )

    @task(3)
    def get_collection(self):
        if self.collection_id:
            self.client.get(
                f"/api/collections/{self.collection_id}?user_id={self.user_id}",
                headers=self.auth_headers()
            )

    @task(2)
    def create_collection(self):
        self.client.post(
            "/api/collections/",
            json={
                "name": f"Nueva colección {random.randint(1,9999)}",
                "user_id": self.user_id
            },
            headers=self.auth_headers()
        )

    @task(2)
    def add_song(self):
        if self.collection_id:
            self.client.post(
                f"/api/collections/{self.collection_id}/songs",
                json={
                    "id_song": random.randint(1,10),
                    "user_id": self.user_id
                },
                headers=self.auth_headers()
            )

    @task(1)
    def list_personal(self):
        self.client.get(
            f"/api/collections/?type=personal&user_id={self.user_id}",
            headers=self.auth_headers()
        )

    @task(1)
    def delete_collection(self):
        if self.collection_id:
            self.client.delete(
                f"/api/collections/{self.collection_id}?user_id={self.user_id}",
                headers=self.auth_headers()
            )