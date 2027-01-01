# Drame Scurte 1.9

Sursa ecranelor aplicației (comună pentru Android și Windows).

- `web/` – catalogul, căutările, filtrele; în `surse.js` se schimbă căutările, genurile și recunoașterea filmelor asiatice
- `player.js` – pagina de redare de pe Android

Partea nativă de Android și cheia de semnare nu sunt aici.

Noutăți 1.6: verificarea zilnică a filmelor șterse de pe YouTube, grupa „Filme asiatice”,
mesaj corect când limita de căutări e atinsă, reluarea căutărilor după schimbarea cheii.

Noutăți 1.7: o singură etichetă nu mai face un film „asiatic”; grupa arată motivul pentru fiecare film.

Noutăți 1.8: filmele asiatice se hotărăsc pe canale – învață din alegeri și are lista „Alege pe canale”.

Noutăți 1.9: „Triere rapidă” (un canal pe ecran, cu poze mari), canale amestecate, mutarea alegerilor între dispozitive.

`windows/` – programul de Windows; `construieste.sh` face pachetul complet, `proba.ps1` îl verifică pe Windows.
