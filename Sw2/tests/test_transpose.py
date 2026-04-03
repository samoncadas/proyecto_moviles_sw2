from locust import HttpUser, task, between
import random

TONALIDADES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

SERVICE_TOKEN = "miclave123"

class TransposeUser(HttpUser):

    wait_time = between(1, 2)
    host = "http://127.0.0.1:3001"

    def on_start(self):
        self.user_id = 1

    def auth_headers(self):
        return {
            "Authorization": SERVICE_TOKEN,
            "Content-Type": "application/json"
        }

    # ---------- TASKS ----------

    @task(5)
    def transpose_song(self):

        origen = random.choice(TONALIDADES)
        destino = random.choice(TONALIDADES)

        self.client.post(
            f"/api/transpose?user_id={self.user_id}",
            json={
                "id_song": random.randint(1, 10),
                "lyric": "[G]Hola [C]mundo [D]esto es [Am]una prueba [G]de transposicion",
                "tone_origin": origen,
                "tone_destiny": destino
            },
            headers=self.auth_headers()
        )

    @task(3)
    def get_history(self):

        self.client.get(
            f"/api/history?user_id={self.user_id}",
            headers=self.auth_headers()
        )

    @task(1)
    def get_notes(self):

        self.client.get(
            "/api/notes",
            headers=self.auth_headers()
        )