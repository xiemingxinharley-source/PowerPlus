# PowerPlus

PowerPlus is an interactive EV battery care prototype. It brings battery diagnostics, mobile charging, and repair appointments together in a responsive app designed for drivers.

PowerPlus 是一个电动车电池管理交互原型，将电池监测、移动充电、维修预约和路线规划整合到同一个界面。

## Try the demo

[Open the public demo](https://powerplus-ev-demo.mingxinxie777518.chatgpt.site/)

Choose **Enter Demo** to use a fictional account and a sample battery.

- **Battery Health** shows voltage, temperature, capacity, estimated range, and charge cycles.
- **Call Buddy** lets you select a charging robot, choose a time and parking space, and request an in-app driving route from your location.
- **PowerPlus Station** demonstrates selecting a repair service, booking an appointment, and reviewing a simulated deposit.
- **My Plan and Support** show sample insurance, care tips, and English and Chinese answers based on the app’s demo content.

Battery data, Bluetooth pairing, reservations, insurance, and payments are simulated. QR decoding works with a camera or image file. Driving routes use OpenStreetMap data and require location permission. Profile changes and demo activity are stored in the current browser.

## Run locally

The app uses HTML, CSS, and JavaScript. No build step or API key is needed.

```sh
python3 -m http.server 3000
```

Open `http://localhost:3000`. Camera and location access require HTTPS or localhost.

## Credits

The map uses [Leaflet](https://leafletjs.com/), [OpenStreetMap](https://www.openstreetmap.org/copyright), and the [FOSSGIS routing service](https://routing.openstreetmap.de/). QR decoding uses [jsQR](https://github.com/cozmo/jsQR). The vendored library licenses are in `vendor/`.
