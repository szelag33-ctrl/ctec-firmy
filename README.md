# Firmy do wyszukiwarki ofert

Lista dodatkowych firm dla wyszukiwarki pracy w badaniach klinicznych. Strona pobiera plik `firmy.json` raz dziennie.

Każdy wpis ma `nazwa` i `system`:

| system | drugie pole | co robi strona |
|---|---|---|
| `greenhouse`, `lever`, `smartrecruiters`, `ashby`, `teamtailor` | `id`: nazwa firmy w tym systemie | pokazuje ogłoszenia firmy |
| `link` | `url`: strona kariery (https) | pokazuje link do strony kariery |

Zasady: tylko oficjalne źródła, które pozwalają na odczyt przez programy. Portali LinkedIn, Pracuj.pl i Praca.pl automat nie czyta; pojedyncze oferty z powiadomień o pracy są w `zbieracz/z-maili.json` (tytuł, firma, miasto, link do portalu) i znikają po 21 dniach. Repozytorium jest publiczne, więc nie ma tu haseł ani danych prywatnych.

Co noc `zbieracz/` czyta też EURES, publiczną europejską bazę ofert, w której są oferty polskich urzędów pracy.
