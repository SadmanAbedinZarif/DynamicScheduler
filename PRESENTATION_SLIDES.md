# DynamicScheduler — Presentation Slides (4-Page Deck)

---

## Slide 1: Variables Considered for the Departure Calculator

### What Variables Determine Departure Time?
To calculate the exact time you need to leave, the engine considers **4 core variables**:

1. **Target Arrival Time & Destination**:
   * The set time and place you need to reach (e.g., a class or meeting tomorrow at 8:00 AM at NSU).
2. **Predictive Traffic Travel Time**:
   * How long the drive will actually take on that specific day and time, including rush-hour delays.
3. **Weather & Waterlogging Buffer**:
   * Extra minutes added if rain or storms are forecasted during your travel window.
4. **Safety Cushion Buffer**:
   * A 10-minute buffer for parking the vehicle, walking to the room, or elevator delays.

### The Core Departure Formula
$$\text{Recommended Departure Time} = \text{Target Arrival Time} - \text{Total Lead Time}$$

$$\text{Total Lead Time} = \text{Traffic Travel Time} + \text{Rain Buffer} + \text{Safety Buffer}$$

---

## Slide 2: Weather Data — API, Access & Calculation

### The API We Use
* **To get future weather info, we have added the Open-Meteo High-Resolution Weather API.**

### What This API Does
* It gives a **7-day hourly forecast** specifically for `Asia/Dhaka` timezone without needing any API key.
* For your exact hour of travel, it provides:
  1. **Rain Probability (%)**: Chance of rain during your trip.
  2. **Rain Intensity (mm/h)**: How heavily it is expected to rain.
  3. **Weather Condition**: Clear sky, morning fog, passing drizzle, or heavy thunderstorm.

### How We Access the Data
* We send a simple `GET` request:
  `GET https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&hourly=precipitation_probability,rain,weather_code&timezone=Asia/Dhaka&forecast_days=7`

### How We Use This Data in the Calculation
* In Dhaka, rain creates severe road waterlogging and slow traffic. We convert rain intensity into lead time minutes:
  * **Heavy Storm / Rain (> 3 mm/h)**: Adds **+20 minutes** buffer.
  * **Moderate Rain (1 – 3 mm/h)**: Adds **+15 minutes** buffer.
  * **Light Rain (< 1 mm/h)**: Adds **+10 minutes** buffer.
  * **Dry Roads**: Adds **0 minutes**.

---

## Slide 3: Traffic Data — API, Access & Calculation

### The API & Model We Use
* **To get traffic info, we have added Google Routes API v2 combined with our Dhaka Urban Traffic Model.**

### What This API Does
* Normal navigation apps only check live traffic right now. 
* By passing a future `departureTime`, **Google Routes queries past historical day-of-week patterns** to predict what traffic historically looks like on that specific day and hour.

### How We Access the Data
* We send a `POST` request to Google Routes:
  `POST https://routes.googleapis.com/directions/v2:computeRoutes`
* In the request body, we pass the future target timestamp:
  ```json
  {
    "origin": { "lat": 23.7465, "lng": 90.3760 },
    "destination": { "lat": 23.8151, "lng": 90.4255 },
    "departureTime": "2026-10-26T08:00:00Z"
  }
  ```

### How We Use This Data in the Calculation
* We calibrate the trip to the **Bangladesh Sunday–Thursday workweek**:
  * **Morning Rush (7:30 AM – 10:30 AM)**: Travel time is scaled by **1.65×** delay factor.
  * **Evening Rush (4:30 PM – 8:30 PM)**: Travel time is scaled by **1.70×** delay factor.
  * **Friday Juma (1:00 PM – 3:00 PM)**: Scaled by **1.25×** delay around major mosques.
* Formula:
  $$\text{Traffic Travel Time} = \text{Free-Flow Drive Time} + \text{Predicted Delay}$$

---

## Slide 4: Putting It All Together — Real-World Calculation Example

### Real-World Scenario in Dhaka
* **Trip**: Dhanmondi 27 to North South University (NSU), Bashundhara
* **Target Arrival Time**: Sunday at 8:00 AM (Bangladesh Workweek Morning)

### Step-by-Step Processing

1. **Step 1: Traffic Time (Google Routes + Dhaka Model)**
   * Free-flow city drive: 25 minutes
   * Sunday morning rush hour delay (1.65×): +16 minutes
   * **Total Drive Time = 41 minutes**

2. **Step 2: Weather Buffer (Open-Meteo API)**
   * Forecast for Sunday 7:30–8:00 AM shows 3.2 mm/h heavy rain.
   * **Rain & Waterlogging Buffer = +20 minutes**

3. **Step 3: Safety Cushion Buffer**
   * Parking & walking buffer = **+10 minutes**

### Final Departure & Alarm Result
$$\text{Total Lead Time} = 41\text{m (drive)} + 20\text{m (rain)} + 10\text{m (cushion)} = \mathbf{71\text{ minutes}}$$

$$\text{Recommended Departure} = \text{8:00 AM} - 71\text{ mins} = \mathbf{6:49\text{ AM}}$$

* **Result**: The app recommends leaving at **6:49 AM** and automatically sets the alarm so the student arrives on time.
