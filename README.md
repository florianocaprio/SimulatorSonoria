# SimulatorSonoria

Editor locale per inserire difetti riproducibili in una traccia audio e confrontarli con l’originale. All’apertura è disponibile una sessione sintetica con quattro regioni sovrapposte.

## Avvio

Richiede Node.js 22.18 o successivo e pnpm 10.34.5.

```sh
pnpm install
pnpm dev
```

Apri [127.0.0.1:5174](http://127.0.0.1:5174). Il server è vincolato a loopback. Il browser decodifica ed elabora l’audio sul Mac.

## Modifica e ascolto

1. Usa **Importa audio** o trascina un file nella finestra. L’importazione riuscita avvia una nuova sessione.
2. Trascina un difetto dal catalogo sulla timeline per creare una regione fino a tre secondi a partire dal punto di rilascio. Puoi anche selezionare un difetto e disegnare la regione trascinando. Per aggiungerne un’altra dello stesso tipo, disegna in un punto libero della sua corsia. Le regioni sovrapposte dello stesso difetto occupano righe distinte.
3. Trascina il corpo della regione per spostarla o i bordi per ridimensionarla. Fai doppio clic per aprire i parametri. Il pannello permette anche di impostare i tempi in secondi, attivare o disattivare il difetto ed eliminarlo.
4. Usa **A Originale** e **B Simulata** per confrontare i due segnali dalla stessa posizione. **Esporta WAV** salva il segnale simulato in float32. Il comando usa lo stesso buffer dell’anteprima **B**.

Usa **Spazio** per la riproduzione, **⌘/Ctrl+Z** per annullare, **⌘/Ctrl+Maiusc+Z** per ripristinare ed **Esc** per uscire dalla modalità di disegno. Con la tastiera puoi selezionare un difetto, portare il focus sull’area di inserimento in fondo alla timeline e premere **Invio** per aggiungerlo al cursore.

## Elaborazione

- Le regioni usano intervalli in campioni interi `[inizio, fine)`. Il DSP applica le regioni nell’ordine di creazione, con brevi raccordi interni, e mantiene invariati i campioni esterni. Rumori e impulsi usano un seed per regione.
- La frequenza di progetto è 48 kHz. Web Audio gestisce la decodifica e l’eventuale ricampionamento. I formati leggibili dipendono dal browser. Il file originale rimane intatto.
- La traccia decodificata resta in memoria. Sono supportati mono e stereo, con un limite di 128 MB per file e 32 milioni di campioni complessivi, circa 5:33 in stereo o 11:06 in mono. La sessione corrente dura fino alla sostituzione del file o alla chiusura della pagina.
- La compressione con perdita usa un modello DSP di banda ridotta, quantizzazione e pre-eco. L’immagine stereo richiede due canali. Il riverbero resta entro la regione. Il WAV float conserva anche eventuali picchi oltre 0 dBFS, che possono saturare in riproduzione o in conversione PCM intera.

## Verifica

```sh
pnpm run typecheck
pnpm test
pnpm exec playwright install chromium
pnpm run test:e2e
pnpm run build
```

I test unitari lavorano su segnali sintetici e verificano i 13 difetti, la composizione delle sovrapposizioni e la struttura del WAV. Il test Chromium importa un WAV sintetico, modifica la timeline e verifica il file esportato. Il motore DSP gira su CPU.
