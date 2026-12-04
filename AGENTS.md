# SimulatorSonoria

- Esegui installazione delle dipendenze, build, test e runtime esclusivamente in Docker. Sul Mac usa Docker Compose. Non avviare server Vite o Chromium di test e non installare pacchetti Node sull’host.
- Usa `docker compose up --build -d --wait` per l’editor e `docker compose run --build --rm test` per il collaudo nel container. La build esegue typecheck e test unitari.
- Pubblica il servizio solo su loopback. Mantieni i file audio, gli export, i dati di sessione e le credenziali fuori dal repository e dal contesto di build.
- Mantieni inalterati i file audio originali. Rappresenta le regioni in campioni interi e usa lo stesso buffer per l’ascolto simulato e l’export WAV.
