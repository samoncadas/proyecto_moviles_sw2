from locust import HttpUser, task, between
import random

SERVICE_TOKEN = "miclave123"

class SongServiceUser(HttpUser):
    wait_time = between(1, 3)
    host = "http://127.0.0.1:5001"

    def on_start(self):
        self.song_id = None
        self.create_initial_song()

    def auth_headers(self):
        return {
            "Authorization": SERVICE_TOKEN,
            "Content-Type": "application/json"
        }

    def create_initial_song(self):
        response = self.client.post(
            "/api/songs/",
            json={
                "name": f"Test Song {random.randint(1,9999)}",
                "lyric": "Letra de prueba locust",
                "tone": "C",
                "author_ids": [1],
                "user_id": 1
            },
            headers=self.auth_headers()
        )

        if response.status_code == 201:
            data = response.json()
            self.song_id = data["song"]["id"]

    # -------- TASKS --------

    @task(5)
    def list_songs(self):
        self.client.get("/api/songs/")

    @task(3)
    def search_song(self):
        self.client.get("/api/songs/?search=Test")

    @task(3)
    def get_song(self):
        if self.song_id:
            self.client.get(f"/api/songs/{self.song_id}")

    @task(2)
    def create_song(self):
        self.client.post(
            "/api/songs/",
            json={
                "name": f"Song {random.randint(1,99999)}",
                "lyric": "Letra generada por locust",
                "tone": "G",
                "author_ids": [1],
                "user_id": 1
            },
            headers=self.auth_headers()
        )

    @task(1)
    def update_song(self):
        if self.song_id:
            self.client.put(
                f"/api/songs/{self.song_id}",
                json={
                    "tone": "D",
                    "user_id": 1
                },
                headers=self.auth_headers()
            )

    @task(1)
    def list_authors(self):
        self.client.get("/api/authors/")