Yhden napin PDF-allekirjoitus — starttipaketti

1) Asenna riippuvuudet:
   npm i @supabase/supabase-js pdf-lib qrcode nodemailer formidable signature_pad
   npm i -D @types/node @types/nodemailer @types/signature_pad

2) Lisää .env.local tiedosto (katso .env.example). Täytä Supabase URL/avaimet ja SMTP-tunnus.

3) Luo Supabasessa bucketit: pdfs ja signatures (private).
   Aja SQL taulujen luomiseen (canvas-ohjeen kohdan 2 SQL).

4) Käynnistä:
   npm run dev
   → http://localhost:3000/dashboard

5) Testaa:
   - Lataa pieni PDF /dashboardista
   - Avaa puhelimella allekirjoituslinkki
   - Piirrä allekirjoitus, nimi ja (halutessa) sähköposti → Valmis
   - Tarkista sähköpostit ja verify-sivu (/verify/[id])

Huom:
- Tämä on MVP. PAdES/varmenneallekirjoitus ei ole mukana.
- Office365: varmista SMTP AUTH mahdollisuus ja SPF/DKIM/DMARC.
