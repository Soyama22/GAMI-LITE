# Riwayat perubahan

## 20 Desember 2026

**Soket** sekarang tergambar di kedua skema, tabel, panduan rakit, dan model 3D:

- Soket banana dari kiri: VBS (merah), GND (hitam), IN− (merah), GND (hitam).
- Soket DC di panel belakang, segaris dengan banana paling kanan: + ke IN+, − ke GND bersama.
- Kabel: probe jarum untuk VBS, jepit buaya untuk IN−, masing-masing dengan kabel hitam ke GND.

**Shunt INA226:** R100 bawaan dicabut, ganti dengan dua R050 ditumpuk menjadi R025 (0,025 Ω).

**Firmware** tidak berubah. USB CDC On Boot sudah aktif di 2.2.0.

## 19 Desember 2026

Rilis pertama di GitHub, firmware 2.2.0.

**Skema digambar ulang** supaya sama dengan firmware dan jalur tembaga PCB:

- SDA ada di GPIO3 dan SCL di GPIO2. Di skema EasyEDA awal, kedua label ini tertukar.
- Katoda D1 menghadap ke VBS. Di skema visual awal, dioda terpasang terbalik.
- GPIO0 membaca titik tengah R1 dan R2. Di skema visual awal, letak resistornya keliru.

**Situs web** menampilkan model 3D GAMI Lite sesuai alat aslinya. Saat digulir, lapisannya terbuka satu per satu.

**Catatan PCB:** pada PDF layout, tulisan SDA dan SCL di samping header tertukar. Jalur tembaganya sudah benar, jadi modul INA226 tetap dipasang dengan VCC di pad kotak.

**Firmware** sekarang satu berkas lengkap yang ditulis di alamat `0x0`.
