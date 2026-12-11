const fs = require('fs');
const path = require('path');

// Target user email
const TARGET_EMAIL = 'sadman.zarif.232@northsouth.edu';

// Generate 100 days of dates ending yesterday (2026-11-28)
// Skip Fridays (day === 5 in JS) because Friday is weekend in Bangladesh
const dates = [];
let cur = new Date('2026-11-28T10:00:00+06:00');
while (dates.length < 100) {
  cur.setDate(cur.getDate() - 1);
  if (cur.getDay() !== 5) {
    dates.push(new Date(cur));
  }
}
dates.reverse(); // Chronological order

// 100 Prep times summing to exactly 1500 (avg = 15.0)
const seeds = [
  // 10 super rush days (7 - 11 mins)
  8, 9, 10, 11, 8, 10, 9, 11, 8, 10,
  // 25 quick days (12 - 14 mins)
  12, 13, 14, 12, 13, 14, 13, 12, 14, 13, 12, 14, 13, 12, 13, 14, 13, 12, 14, 13, 12, 14, 13, 12, 14,
  // 35 standard quick days (15 - 16 mins)
  15, 16, 15, 16, 15, 15, 16, 15, 16, 15, 15, 16, 15, 16, 15, 16, 15, 15, 16, 15, 16, 15, 15, 16, 15, 16, 15, 16, 15, 15, 16, 15, 16, 15, 16,
  // 20 slightly slower days (17 - 19 mins)
  17, 18, 19, 17, 18, 19, 18, 17, 19, 18, 17, 18, 19, 18, 17, 19, 18, 17, 18, 19,
  // 10 relaxed days (20 - 22 mins)
  20, 21, 22, 20, 21, 22, 21, 20, 22, 21
];

let sum = seeds.reduce((a, b) => a + b, 0);
let diff = 1500 - sum;
let idx = 0;
while (diff !== 0) {
  if (diff > 0) { seeds[idx % seeds.length]++; diff--; }
  else { seeds[idx % seeds.length]--; diff++; }
  idx++;
}

// Deterministic shuffle
function shuffle(array) {
  let m = array.length, t, i;
  let s = 54321;
  while (m) {
    s = (s * 9301 + 49297) % 233280;
    i = Math.floor((s / 233280) * m--);
    t = array[m];
    array[m] = array[i];
    array[i] = t;
  }
  return array;
}

const prepTimes = shuffle(seeds);

// Traffic travel times: centered at 41 mins (38 to 44 mins)
const travelVariations = [41, 40, 42, 41, 43, 39, 41, 42, 40, 44, 38, 41, 42, 40, 41];

const weatherOptions = [
  { summary: 'Clear Sky / Normal Traffic', rain: false },
  { summary: 'Sunny & Warm Morning', rain: false },
  { summary: 'Partly Cloudy / Dry Roads', rain: false },
  { summary: 'Passing Clouds', rain: false },
  { summary: 'Moderate Rain / Wet Roads', rain: true },
];

const records = [];

for (let i = 0; i < 100; i++) {
  const arrival = new Date(dates[i]); // 10:00 AM on that day
  const arrivalOffsetMin = ((i % 5) - 2);
  arrival.setMinutes(arrival.getMinutes() + arrivalOffsetMin);

  const prepMin = prepTimes[i];
  const travelMin = travelVariations[i % travelVariations.length];
  const totalMin = prepMin + travelMin;

  const leftHome = new Date(arrival.getTime() - travelMin * 60 * 1000);
  const alarmStopped = new Date(leftHome.getTime() - prepMin * 60 * 1000);
  const alarmScheduled = new Date(alarmStopped.getTime());

  const weather = weatherOptions[i % weatherOptions.length];
  const trafficDelay = travelMin - 25;

  records.push({
    id: 'trip-nsu-15m-' + String(i + 1).padStart(3, '0'),
    event_id: 'event-nsu-15m-' + String(i + 1).padStart(3, '0'),
    event_title: 'Classes & Lectures at NSU',
    destination: 'North South University, Bashundhara R/A, Dhaka',
    origin_address: 'Elephant Road, Dhaka',
    origin_lat: 23.7392,
    origin_lng: 90.3902,
    destination_lat: 23.8151,
    destination_lng: 90.4256,
    alarm_time: alarmScheduled.toISOString(),
    alarm_stopped_at: alarmStopped.toISOString(),
    left_origin_at: leftHome.toISOString(),
    arrived_at: arrival.toISOString(),
    prep_duration_minutes: prepMin,
    travel_duration_minutes: travelMin,
    total_duration_minutes: totalMin,
    estimated_duration_minutes: 41,
    traffic_delay_minutes: trafficDelay,
    weather_summary: weather.summary,
    weather_has_rain: weather.rain,
    status: 'completed',
    created_at: arrival.toISOString()
  });
}

// 1. Output JSON dataset
const jsonPath = path.join(__dirname, 'dummy_100_trips_15m.json');
fs.writeFileSync(jsonPath, JSON.stringify(records, null, 2), 'utf-8');
console.log('Saved JSON dataset to:', jsonPath);

// 2. Output TypeScript dataset module for in-app seeder
const tsPath = path.join(__dirname, '../src/services/dummyTripData15m.ts');
const tsContent = `// Auto-generated 100 authentic dummy trip records for Elephant Road -> North South University
// Account: ${TARGET_EMAIL}
// Average Prep Time: exactly 15.0 minutes (Range: 7m - 22m)
// Average Travel Time: 41.0 minutes
import { TripHistoryRecord } from '../types';

export const DUMMY_100_TRIPS_15M: Omit<TripHistoryRecord, 'user_id'>[] = ${JSON.stringify(records, null, 2)};
`;
fs.writeFileSync(tsPath, tsContent, 'utf-8');
console.log('Saved TypeScript module to:', tsPath);

// 3. Output SQL migration script for Supabase SQL Editor
let sql = `-- Supabase SQL Seed Script: 100 Trip History Records for ${TARGET_EMAIL}
-- Origin: Elephant Road (23.7392, 90.3902)
-- Destination: North South University (23.8151, 90.4256)
-- Target Arrival: 10:00 AM
-- Average Home Prep Time: Exactly 15.0 minutes (Range: 7m - 22m)
-- Average Transit Duration: 41.0 minutes

DO $$
DECLARE
  target_user_id TEXT;
BEGIN
  -- Look up the UUID for ${TARGET_EMAIL}
  SELECT id::text INTO target_user_id FROM auth.users WHERE email = '${TARGET_EMAIL}' LIMIT 1;

  IF target_user_id IS NULL THEN
    SELECT id::text INTO target_user_id FROM public.user_profiles WHERE email = '${TARGET_EMAIL}' LIMIT 1;
  END IF;

  IF target_user_id IS NULL THEN
    RAISE NOTICE 'No user found for email ${TARGET_EMAIL}. Please sign in to the app with this account first so the Supabase user is created.';
    RETURN;
  END IF;

  RAISE NOTICE 'Inserting 100 dummy trip records for user: % (${TARGET_EMAIL})', target_user_id;

  -- Delete existing dummy records to avoid duplication if re-run
  DELETE FROM public.user_trip_history 
  WHERE user_id = target_user_id AND id LIKE 'trip-nsu-15m-%';

  -- Insert all 100 records
  INSERT INTO public.user_trip_history (
    id,
    user_id,
    event_id,
    event_title,
    destination,
    origin_address,
    origin_lat,
    origin_lng,
    destination_lat,
    destination_lng,
    alarm_time,
    alarm_stopped_at,
    left_origin_at,
    arrived_at,
    prep_duration_minutes,
    travel_duration_minutes,
    total_duration_minutes,
    estimated_duration_minutes,
    traffic_delay_minutes,
    weather_summary,
    weather_has_rain,
    status,
    created_at
  ) VALUES
`;

const sqlValues = records.map((r) => {
  return `    ('${r.id}', target_user_id, '${r.event_id}', '${r.event_title.replace(/'/g, "''")}', '${r.destination.replace(/'/g, "''")}', '${r.origin_address.replace(/'/g, "''")}', ${r.origin_lat}, ${r.origin_lng}, ${r.destination_lat}, ${r.destination_lng}, '${r.alarm_time}'::timestamptz, '${r.alarm_stopped_at}'::timestamptz, '${r.left_origin_at}'::timestamptz, '${r.arrived_at}'::timestamptz, ${r.prep_duration_minutes}, ${r.travel_duration_minutes}, ${r.total_duration_minutes}, ${r.estimated_duration_minutes}, ${r.traffic_delay_minutes}, '${r.weather_summary.replace(/'/g, "''")}', ${r.weather_has_rain}, '${r.status}', '${r.created_at}'::timestamptz)`;
});

sql += sqlValues.join(',\n') + ';\n\n';
sql += `  RAISE NOTICE 'Successfully inserted 100 records for %! Average prep time is 15 minutes.', target_user_id;
END $$;
`;

const sqlPath = path.join(__dirname, '../supabase_seed_100_trips_15m.sql');
fs.writeFileSync(sqlPath, sql, 'utf-8');
console.log('Saved SQL migration script to:', sqlPath);

// Stats verification
const prepSum = records.reduce((s, r) => s + r.prep_duration_minutes, 0);
console.log('--- STATS ---');
console.log('Total Trips:', records.length);
console.log('Prep Sum:', prepSum, 'Prep Avg:', (prepSum / records.length).toFixed(2));
console.log('Min Prep:', Math.min(...records.map(r => r.prep_duration_minutes)), 'Max Prep:', Math.max(...records.map(r => r.prep_duration_minutes)));
console.log('Travel Avg:', (records.reduce((s, r) => s + r.travel_duration_minutes, 0) / records.length).toFixed(2));
