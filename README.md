<p align="center"><img src="docs/logo-gelap.webp" width="620" alt="GAMI Lite"></p>

# GAMI Lite: Onion Fixit Probe

> Current measurement probe untuk teknisi handphone, berbasis ESP32-C3.

![ESP32-C3](https://img.shields.io/badge/chip-ESP32--C3-blue)
![License HW](https://img.shields.io/badge/hardware-CERN--OHL--P%20v2-green)
![License FW](https://img.shields.io/badge/firmware-proprietary-red)

<img src="docs/gami-lite.webp" width="520" alt="GAMI Lite dalam casing putih dengan empat soket banana">

**[Buka situs GAMI Lite](https://soyama22.github.io/GAMI-LITE/)**: flash firmware, skema, layout PCB, dan panduan rakit.

## Apa itu GAMI Lite?

GAMI Lite adalah probe pengukuran arus untuk diagnosis kerusakan handphone. Konsep alat oleh **Rizal Fikri**, PCB dan skematik oleh **Gamma**, casing oleh **Ivan Mabrury** (ONION FIXIT), untuk membantu teknisi handphone menganalisa konsumsi arus saat proses boot dan operasi perangkat.

## Flash firmware

Firmware bisa di-flash langsung dari browser (Chrome atau Edge di komputer), tanpa install software apapun.

**[Buka halaman flash](https://soyama22.github.io/GAMI-LITE/#flash)**

Atau flash manual dengan `esptool`:

```bash
esptool.py --chip esp32c3 --port /dev/ttyUSB0 write_flash 0x0 firmware/gami-lite-v2.2.0.bin
```

Berkas ini sudah lengkap (bootloader, tabel partisi, dan aplikasi), jadi cukup ditulis sekali di alamat `0x0`. Hash-nya ada di [`firmware/SHA256SUMS`](firmware/SHA256SUMS).

Firmware dibangun dengan **USB CDC On Boot aktif**: data probe keluar lewat port USB-C ESP32-C3, tanpa konverter serial tambahan.

## Skema

![Diagram pengkabelan GAMI Lite](schematic/gami-lite-pengkabelan.svg)

| Modul INA226 | Lewat | ESP32-C3 |
|---|---|---|
| VCC | langsung | 3.3 |
| GND | langsung | G |
| SDA | langsung | GPIO3 |
| SCL | langsung | GPIO2 |
| VBS | D1 (katoda ke VBS), lalu R3 3k3 | GPIO1 |
| IN− | R2 10k, dengan R1 10k ke GND | GPIO0 |

| Soket | Letak | Ke |
|---|---|---|
| Banana 1, merah | Panel depan, paling kiri | IN− |
| Banana 2, hitam | Panel depan | GND bersama |
| Banana 3, merah | Panel depan | VBS |
| Banana 4, hitam | Panel depan, paling kanan | GND bersama |
| Soket DC, + | Panel belakang | IN+ |
| Soket DC, − | Panel belakang | GND bersama |

**Shunt:** cabut resistor R100 bawaan INA, ganti dengan R050 disusun saling menumpuk. Solder kedua ujungnya. Dua R050 yang ditumpuk menjadi R025 (0,025 Ω). Cara ini dipakai karena R025 sulit didapat di pasaran Indonesia.

- [Diagram pengkabelan (PDF)](schematic/gami-lite-pengkabelan.pdf), cocok untuk pemula
- [Skema teknis (PDF)](schematic/gami-lite-skema.pdf), dengan nomor pin

## Panduan rakit

Ada dua cara mendapatkan PCB, dan langkah perakitannya sama:

- **Transfer toner (DIY)**: cetak [layout transfer toner](pcb/gami-lite-transfer-toner.pdf) pada skala 100%. Berkasnya sudah dicerminkan, jangan dicerminkan lagi.
- **PCB jadi**: PCB cetak profesional, bisa dibeli langsung dari ONION FIXIT.

**[Buka panduan rakit](https://soyama22.github.io/GAMI-LITE/#rakit)**

## Isi repo

| Folder | Isi |
|---|---|
| `firmware/` | File binary (.bin) siap flash |
| `schematic/` | Diagram pengkabelan dan skema teknis (PDF dan SVG) |
| `pcb/` | Layout PCB dan berkas transfer toner |
| `docs/` | Halaman situs web |
| `web/` | Sumber adegan 3D (three.js) |

Situs diterbitkan dari cabang `gh-pages`. Setelah mengubah isi repo dan commit, jalankan `./publish.sh`. Kalau mengubah adegan 3D, bangun dulu dengan `cd web && npm install && npm run bangun`.

## Lisensi

- **Hardware** (skematik, PCB, panduan rakit): [CERN-OHL-P v2](LICENSE). Bebas digunakan, dimodifikasi, dan diproduksi. Wajib mencantumkan kredit ke desainer asli.
- **Firmware**: [Proprietary](FIRMWARE-LICENSE). Binary boleh digunakan gratis untuk perangkat GAMI Lite. Dilarang mendistribusikan ulang atau melakukan reverse engineering.

## Kredit

- **PCB dan skematik**: [Gamma](https://github.com/Soyama22)
- **Konsep alat**: Rizal Fikri
- **Casing**: Ivan Mabrury
- **Firmware**: [Gamma](https://github.com/Soyama22) dan Rizal Fikri
- **Develop web**: [Beel Dominance](https://github.com/666midnightdev)

*Peel Deeper, Reach The Next Level*
