# Digitraffic Live for Home Assistant

Home Assistant integration that turns Fintraffic's live ships, trains and road traffic data, Traficom's nautical
warnings and Väylävirasto's water restriction areas into map feeds, road weather station sensors and railway station
departures and arrivals.

[![GitHub Release][releases-shield]][releases] [![GitHub Release Date][release-date-shield]][releases] [![Downloads][downloads-shield]][releases] [![Marketplace][marketplace-shield]][marketplace] [![License][license-shield]](LICENSE)

<img src="https://raw.githubusercontent.com/jesmak/digitraffic_live/main/docs/images/dashboard-light.png#gh-light-mode-only" width="1280" alt="A dashboard around Tampere, with a map of trains coloured by their delay, road weather stations with their temperatures and a road works site, the list of them beside it with a late train's details open, the departures from Tampere station, and the road conditions at three road weather stations">
<img src="https://raw.githubusercontent.com/jesmak/digitraffic_live/main/docs/images/dashboard-dark.png#gh-dark-mode-only" width="1280" alt="A dashboard around Tampere, with a map of trains coloured by their delay, road weather stations with their temperatures and a road works site, the list of them beside it with a late train's details open, the departures from Tampere station, and the road conditions at three road weather stations">

## What is it?

A custom component that turns live ships, trains and road traffic data from
[Fintraffic's Digitraffic](https://www.digitraffic.fi/) open data into **map feeds**: one sensor per feed, holding
everything in it as GeoJSON.

Show the feeds on a map with [map-feed-card](https://github.com/jesmak/map-feed-card), which draws heading arrows,
colours by ship type or train delay, and shows each item's details beside the map or in a list. The feed format is
documented in [map-feed-format.md](https://github.com/jesmak/map-feed-card/blob/main/docs/map-feed-format.md), so other integrations and template entities can produce feeds
for the same card.

- **Ship feeds:** AIS positions inside an area, with names, types, destinations and draughts from the vessel
  register. Icebreakers can be highlighted.
- **Train feeds:** GPS positions of running trains on a route or inside an area, with delays, the last station
  passed, the next stop with track, passenger notices, and the composition when a popup is opened. Optionally with the
  track each train has run along, and the stops it has ahead.
- **Traffic message feeds:** road works, traffic announcements and accidents, weight restrictions and exempted
  transports, with the stretch of road they cover, their times, working hours and restrictions.
- **Road maintenance feeds:** snow ploughs, gritters and other maintenance vehicles on state roads, and optionally
  where they have worked in the last hours.
- **Road condition feeds:** Fintraffic's driving conditions for sections of the main roads, now or up to 12 hours
  ahead.
- **Road weather station feeds:** road and air temperature, road surface, grip, wind and precipitation.
- **Weather camera feeds:** the latest picture from each view of Fintraffic's road cameras.
- **Nautical warning feeds:** Traficom's warnings in force for boats and ships, such as faults in aids to navigation,
  dredging and firing exercises, on the sea and the inland waters, with the area or line each one covers.
- **Water restriction feeds:** Väylävirasto's standing restriction areas on the water, such as speed limits, wake
  bans and motor vessel bans, as dashed outlines with their restrictions, dates and exceptions.
- **Road weather stations and weather cameras** as devices of their own: sensors for road and air temperature, road
  surface, grip and its grade, road weather warnings, wind, precipitation and visibility, and an image entity for
  each camera view. The integration comes with a dashboard card for each, the
  [road conditions card](#road-conditions-card) for the stations and the [road cameras card](#road-cameras-card) for the
  cameras.
- **Station departures:** the next passenger trains to leave or reach a railway station, the departures optionally only
  those that stop at another station later, with live estimates, delays, tracks, cancellations and their reasons.
  Shown by [departures-card](https://github.com/jesmak/departures-card).
- **Ports** as devices of their own: whether winter navigation restricts or suspends the port, with the periods to
  come, and for a Finnish port the ships arriving and leaving, with their berths, also shown by departures-card.

## Installation

### With the Marketplace

1. Open Settings › Marketplace and search for Digitraffic Live
2. Open it and choose Install
3. Restart Home Assistant
4. Add the integration in Settings › Devices & services, then add feeds from its page
5. Refresh your browser to make the [road conditions card](#road-conditions-card) and the
   [road cameras card](#road-cameras-card) usable and visible in the card picker

### Manual

1. Download the source code from the latest release
2. Copy the `custom_components/digitraffic_live` folder to your Home Assistant installation's
   `config/custom_components` folder
3. Restart Home Assistant
4. Add the integration in Settings › Devices & services, then add feeds from its page
5. Refresh your browser to make the [road conditions card](#road-conditions-card) and the
   [road cameras card](#road-cameras-card) usable and visible in the card picker

## Settings

### Integration

| Name     | Type | Description                                            | Default                   |
| -------- | ---- | ------------------------------------------------------ | ------------------------- |
| language | enum | Language of the texts written into feeds, `fi` or `en` | Home Assistant's language |

### Ship feed

Add with **Add ship feed** on the integration page. Every feed creates one sensor named after the feed.

| Name                  | Type    | Description                                                                      | Default     |
| --------------------- | ------- | -------------------------------------------------------------------------------- | ----------- |
| Name                  | string  | Name of the feed and its sensor                                                  |             |
| Area                  | circle  | Centre and radius, picked on a map                                               | home, 15 km |
| Ship types            | list    | `cargo`, `tanker`, `passenger`, `pilot`, `tug`, `fishing`, `pleasure`, `other`   | all         |
| Include moored        | boolean | Include moored and anchored ships                                                | on          |
| Highlight icebreakers | boolean | Uses winter navigation data. Icebreakers are shown whatever the type filters say | off         |
| Maximum position age  | minutes | Ships whose latest position is older are left out                                | 30          |
| Trail length          | minutes | How long a trail the selected ship has behind it, 0–360, where 0 leaves them out | 0           |
| Update interval       | seconds | How often the feed is fetched, at least 30                                       | 60          |

Digitraffic has only each ship's latest position, so a trail grows from when trails are turned on, with one position per
update. Trails are kept over a restart. A shorter update interval follows a winding fairway more closely. Trails need
map-feed-card 2.0.0 or newer, which shows them only while the ship is selected.

### Train feed

Add with **Add train feed** on the integration page. Choose route stations, an area, or both.

| Name                 | Type    | Description                                                                                    | Default     |
| -------------------- | ------- | ---------------------------------------------------------------------------------------------- | ----------- |
| Name                 | string  | Name of the feed and its sensor                                                                |             |
| Route stations       | list    | Only trains that stop at every chosen station, e.g. Lappeenranta, or Helsinki and Lappeenranta |             |
| Train categories     | list    | Long-distance, commuter, cargo, locomotive, test drive, on-track machines, shunting            | all         |
| Limit to an area     | boolean | Only trains inside the area                                                                    | off         |
| Area                 | circle  | Centre and radius, picked on a map                                                             | home, 30 km |
| Maximum position age | minutes | Trains whose latest position is older are left out                                             | 15          |
| Trail length         | minutes | How long a trail the selected train has behind it, 0–360, where 0 leaves trails out            | 0           |
| Route ahead          | boolean | A dashed line from the selected train through its coming stops                                 | off         |
| Update interval      | seconds | How often the feed is fetched, at least 30                                                     | 60          |

A trail follows the train's GPS positions and fades out at its oldest end. On a route it is complete from the first
update, as Digitraffic has the past positions too. Without route stations only about the last hour and a half is fetched
at first, and a longer trail grows from there. Where a train's position stood still for a while and then caught up, the
trail is a straight line, and where it was silent for over 25 kilometres, the trail has a gap.

The route ahead is straight lines from stop to stop, not the track. Trails and the route ahead need map-feed-card 2.0.0
or newer, which shows them only while the train is selected, as trains on the same track would cover each other's.

Trails make a feed larger. With half an hour of them, a feed of every train in Finland grows by about 120 kB, which
Home Assistant sends to every open dashboard at each update, so keep them short or the feed small.

### Traffic message feed

Add with **Add traffic message feed**. Road works, announcements and restrictions whose road stretch or area touches
the feed's area are included.

| Name                       | Type    | Description                                                                          | Default     |
| -------------------------- | ------- | ------------------------------------------------------------------------------------ | ----------- |
| Name                       | string  | Name of the feed and its sensor                                                      |             |
| Area                       | circle  | Centre and radius, picked on a map                                                   | home, 30 km |
| Message types              | list    | Road works, traffic announcements, weight restrictions, exempted transports          | all         |
| Road works starting within | days    | Upcoming road works are included this many days ahead. `0` shows only those in force | 7           |
| Update interval            | seconds | How often the feed is fetched, at least 30                                           | 300         |

### Road maintenance feed

Add with **Add road maintenance feed**. Covers state roads maintained under Fintraffic's contracts. Most city
streets are not included.

| Name                            | Type    | Description                                              | Default     |
| ------------------------------- | ------- | -------------------------------------------------------- | ----------- |
| Name                            | string  | Name of the feed and its sensor                          |             |
| Area                            | circle  | Centre and radius, picked on a map                       | home, 30 km |
| Tasks                           | list    | Ploughing, salting, sanding, brushing and 43 other tasks | all         |
| Maximum position age            | minutes | Vehicles whose latest position is older are left out     | 60          |
| Show where vehicles have worked | boolean | Draw the vehicles' routes as lines                       | on          |
| Routes from the last            | hours   | How far back routes are drawn, at most 24                | 2           |
| Update interval                 | seconds | How often the feed is fetched, at least 30               | 60          |

Digitraffic gives a vehicle no id of its own, only that of the stretch it drove last, which changes every few
minutes. The feed follows a vehicle from one update to the next along its route, so its marker keeps its id while the
route goes on. When the route breaks, such as in a gap in Digitraffic's data, the vehicle starts over as a new item,
and its details close if they are open. A route line's id changes when its oldest stretch falls out of **Routes from
the last**.

### Road condition feed

Add with **Add road condition feed**. Road sections are drawn as lines coloured by driving conditions.

| Name                 | Type    | Description                                               | Default     |
| -------------------- | ------- | --------------------------------------------------------- | ----------- |
| Name                 | string  | Name of the feed and its sensor                           |             |
| Area                 | circle  | Centre and radius, picked on a map                        | home, 50 km |
| Time                 | enum    | Now, or in 2, 4, 6 or 12 hours                            | now         |
| Only poor conditions | boolean | Leave out sections whose conditions are normal or unknown | off         |
| Update interval      | seconds | How often the feed is fetched, at least 30                | 600         |

### Road weather station and weather camera feeds

Add with **Add road weather station feed** or **Add weather camera feed**. Both have a name, an area (home, 30 km
by default) and an update interval (300 and 600 seconds). Station markers show the air temperature, or the road
temperature if you choose so with **Value on the map**. The popup has both. Markers turn amber when the station
gives any warning, its road is frosty, snowy or slushy, or its grip is that of a winter road (see
[Grip condition](#grip-condition)). They turn red when the road is icy, the station raises an alarm or its grip is
very slippery.

### Nautical warning feed

Add with **Add nautical warning feed**. The warnings in force whose point, line or area touches the feed's area are
included, on the sea and on the inland waters. Each is a warning sign on the map, with its type, place and text in
the popup, and its area or line drawn with it. The warning text and place come from Traficom in capitals and are
shown as they are.

| Name            | Type    | Description                                | Default     |
| --------------- | ------- | ------------------------------------------ | ----------- |
| Name            | string  | Name of the feed and its sensor            |             |
| Area            | circle  | Centre and radius, picked on a map         | home, 50 km |
| Update interval | seconds | How often the feed is fetched, at least 30 | 600         |

A warning has no end time. It is in the feed for as long as Traficom publishes it.

### Water restriction feed

Add with **Add water restriction feed**. The restriction areas in force that touch the feed's area are included, on
the sea and on the inland waters. Each is a dashed outline on the map, under the feed's other items, and a tap inside
it shows its place, its restrictions with the speed of a speed limit, the fairway it is on, when it came into force,
and its notes and exceptions. The notes and exceptions come from Väylävirasto in Finnish and are shown as they are.

| Name              | Type    | Description                                                                  | Default     |
| ----------------- | ------- | ---------------------------------------------------------------------------- | ----------- |
| Name              | string  | Name of the feed and its sensor                                              |             |
| Area              | circle  | Centre and radius, picked on a map                                           | home, 30 km |
| Restriction types | list    | Areas with one of these restrictions are included. Leave empty for all types | all         |
| Update interval   | seconds | How often the feed is fetched, at least 30                                   | 3600        |

The restriction types are speed limits, wake bans, motor vessel bans, engine power limits, jet ski bans, water-skiing
bans, windsurfing bans, anchoring bans, berthing bans and other restrictions. An area whose restriction has an end
date is left out once the date has passed.

The areas are not for navigation, as Väylävirasto says of its data. Follow the signs on the water.

### Road weather station

Add with **Add road weather station** to get sensors for one station anywhere in Finland, for example to show on a
dashboard. The station becomes a device named after it, with a sensor for each of these values that the station
reports, which the [road conditions card](#road-conditions-card) shows:

| Sensor               | Description                                                                          |
| -------------------- | ------------------------------------------------------------------------------------ |
| Road temperature     | °C                                                                                   |
| Air temperature      | °C                                                                                   |
| Road surface         | Dry, moist, wet, wet and salty, frost, snow, ice, probably moist and salty or slushy |
| Grip                 | Friction coefficient µ, 0–1                                                          |
| Grip condition       | Good or fair grip, good or fair winter conditions, slippery or very slippery         |
| Road weather warning | OK, beware, alarm, frost or rain                                                     |
| Wind speed           | m/s                                                                                  |
| Wind gusts           | m/s                                                                                  |
| Precipitation        | None, or light, moderate or heavy rain, snow or sleet                                |
| Precipitation type   | None, drizzle, rain, snow, sleet, hail, freezing drizzle, freezing rain and others   |
| Rain intensity       | mm/h                                                                                 |
| Visibility           | km                                                                                   |

Stations have up to four road sensors and two optical sensors, and many lack the first of them. Each value comes from
the first sensor that has one, road sensors before optical ones. A value that the station doesn't report gets no sensor,
and one it starts reporting later gets its sensor then. Values are fetched every 300 seconds, and **Change road weather
station** changes the interval. Wind is in m/s, as Finnish weather services give it. If you prefer km/h, change the unit
in the entity's settings.

#### Grip condition

The grip condition follows the slipperiness classification of the Finnish Road Administration, as published by the
Finnish Meteorological Institute (Nurmi, Hippi and Juga, _Evaluation of FMI's new forecast model of road surface
friction_, SIRWEC 2010). The classification puts the two highest classes together as a good road condition. Here
they are kept apart as good and fair grip.

| Grip µ      | Condition              | Typical surface        | On the map |
| ----------- | ---------------------- | ---------------------- | ---------- |
| 0.45 and up | Good grip              | Clear                  |            |
| 0.30–0.44   | Fair grip              | Clear                  |            |
| 0.25–0.29   | Good winter conditions | Rough ice, packed snow | Amber      |
| 0.20–0.24   | Fair winter conditions | Packed snow            | Amber      |
| 0.15–0.19   | Slippery               | Icy                    | Amber      |
| below 0.15  | Very slippery          | Wet ice                | Red        |

A value on a limit belongs to the class above it. The condition comes from the grip alone. The road surface sensor
tells whether the road is dry or wet, and a wet road often still has good grip.

### Weather camera

Add with **Add weather camera** to get the pictures of one camera anywhere in Finland. The camera becomes a device with
an image entity for each of its views, named after the direction it looks, such as _Imatralle_. Cameras take a new
picture about every ten minutes, and the image entity updates when they do. New pictures are checked for every 600
seconds, and **Change weather camera** changes the interval. A view with no new picture for 24 hours is unavailable,
as its camera is broken, and Digitraffic shows only an "Image not available" placeholder for it by then.

The [road cameras card](#road-cameras-card) shows the pictures, and those of the last 24 hours.

### Station departures

Add with **Add station departures** to get a sensor with the next passenger trains to leave one station, to reach it,
or both. Both makes two sensors from one request, the arrivals named after the departures with "arrivals" added. The
direction is chosen when the station is added, and can't be changed after. Cargo and work trains are left out.

<img src="https://raw.githubusercontent.com/jesmak/digitraffic_live/main/docs/images/station-departures-light.png#gh-light-mode-only" width="510" alt="A station departures sensor on departures-card, with a track works notice, the next train large with its delay and track, and a cancelled train among the ones after it">
<img src="https://raw.githubusercontent.com/jesmak/digitraffic_live/main/docs/images/station-departures-dark.png#gh-dark-mode-only" width="510" alt="A station departures sensor on departures-card, with a track works notice, the next train large with its delay and track, and a cancelled train among the ones after it">

| Name             | Type    | Description                                                                                             | Default    |
| ---------------- | ------- | ------------------------------------------------------------------------------------------------------- | ---------- |
| Name             | string  | Name of the sensor                                                                                      |            |
| Station          | station | The station the trains leave from or arrive at                                                          |            |
| Trains           | choice  | Departures, arrivals or both                                                                            | departures |
| Stops at         | station | Only departing trains that stop at this station later, such as only those from Helsinki to Lappeenranta |            |
| Number of trains | number  | How many of the next trains not cancelled each sensor lists, 1–20, with the cancelled ones among them   | 5          |
| Update interval  | seconds | How often the trains are fetched, at least 30                                                           | 60         |

### Port

Add with **Add port**, and pick the port from winter navigation's ports in Finland and its neighbours and the Finnish
ports that have ship calls. A port without ship calls, as every foreign port is, is added straight away, with its
restrictions and suspensions. A port with them asks what to follow. A port can be added once.

| Name                     | Type    | Description                                                                         | Default |
| ------------------------ | ------- | ----------------------------------------------------------------------------------- | ------- |
| Follow winter navigation | boolean | The port's traffic restrictions and suspensions, for a port winter navigation lists | on      |
| Follow ships             | boolean | The port's arriving and leaving ships                                               | on      |
| Number of ships          | number  | How many of the next ships each of the two sensors lists, 1–20                      | 5       |

A place's restrictions can be under another name than its ships. Kitee's ships are under Kitee and its restrictions
under Puhos, so following both takes both ports.

Digitraffic lists Hamina's ships under Kotka's code, the two being one port company. Hamina has the ships at its own
harbours and Kotka the rest. A ship at anchor or at an unknown harbour is listed at both.

A port is updated every ten minutes.

## Sensors

Every feed has one sensor, whose state is the number of items in the feed, which are ships, trains, traffic
messages, maintenance vehicles, weather stations, cameras, nautical warnings or water restriction areas. For road condition feeds it is the number of road sections with
poor or extremely poor conditions, which is handy in automations. The attributes follow the
[Map Feed format](https://github.com/jesmak/map-feed-card/blob/main/docs/map-feed-format.md):

| Name               | Description                                              |
| ------------------ | -------------------------------------------------------- |
| `map_feed_version` | Always `1`                                               |
| `geojson`          | The feed's items as a GeoJSON FeatureCollection          |
| `area`             | The feed's area, if it has one                           |
| `updated`          | When the feed's items last changed                       |
| `attribution`      | Data credit                                              |
| `feed_type`        | `ship`, `train`, `road` or `sea`, what the feed is about |
| `list`             | For trains, the orders the card's list offers            |

None of the attributes are stored in the recorder, only the count. A feed that can't be fetched becomes
unavailable until the next successful update.

### Station departures

A station departures sensor's state is the time of the next train that isn't cancelled, and an arrivals sensor's the
time of the next one that hasn't come in either. The time is the live estimate when there is one, otherwise the
timetable time. The attributes follow the
[departures format](https://github.com/jesmak/departures-card/blob/main/docs/departures-format.md), which
[departures-card](https://github.com/jesmak/departures-card) shows:

| Name                 | Description                                                  |
| -------------------- | ------------------------------------------------------------ |
| `departures_version` | Always `1`                                                   |
| `direction`          | `arrivals`, or `departures` for a station of both directions |
| `stop_id`            | The station's short code, e.g. `HKI`                         |
| `stop_name`          | The station's name                                           |
| `notices`            | Station-wide notices in force now                            |
| `departures`         | The next departures or arrivals, soonest first               |
| `attribution`        | Data credit                                                  |

Each departure has its train (`IC 45`, or the line letter of a commuter train), where it is heading, the timetable
time and the live estimate, the delay in seconds, the track, and whether it is cancelled. A train's own passenger
notice, such as "Passengers are directed to train S 106", is in `notice`. Without one, a cancelled or late train has
the reason there instead, in the integration's language: rolling stock, track work, traffic control and so on.
Digitraffic gives the reasons as category codes. Their texts are the integration's own.

An arrivals sensor lists the trains coming in, in the same shape, with where each comes from, its first station, in
place of where it is heading. A train that starts at the station has no arrival, and a train through it is on both
sensors. A ring train back where it started, as the I and P trains at Helsinki, comes from there, and one through the
station twice, as they pass Pasila, is listed once, by its pass still to come. An arrival that has come in is marked
`arrived`, with its actual time as the estimate, and stays for half an hour after it, as does a cancelled one. A
departure is listed until a minute past its time, a cancelled one too. The number of trains counts those not cancelled,
still to come for arrivals, and the cancelled ones among them are listed too, so a run of cancellations doesn't push the
next train off the list. The latest two arrivals that are over, come in or cancelled and past their time, are listed
besides them. "Stops at" limits departures only, so it can't be set for arrivals or both.

`notices` holds Digitraffic's passenger notices for the whole station while they are in force, such as track works
with buses replacing trains, in the integration's language when Digitraffic has it, otherwise in Finnish. The
departures and the notices aren't stored in the recorder, only the next departure time and the station's other,
small attributes.

### Ports

A port followed for winter navigation has two entities:

- **Traffic restriction**, `none` or `restricted`: whether winter navigation restricts the port now, that is, which
  ships get icebreaker assistance there, by their ice class and size. `restriction` is the restriction in force, as
  winter navigation writes it, such as `II 2000` or `IA 4000 (2000 t)`. `restrictions` lists every period
  winter navigation keeps for the port, the past ones too, so it shows when the ice season began and ended, each in
  order with its `start`, `end` (none when open-ended) and `restriction`.
- **Suspension**, on while the port is suspended. `reason` is `bad_weather`, `crew_change` or another reason as
  winter navigation writes it, `port_closed` whether the port is closed to every operation, and `suspensions` lists
  every suspension winter navigation keeps for the port, each with its `start`, `end`, `reason` and `port_closed`.

Both change at the next update after a period starts or ends, within ten minutes.

A port followed for ships has a departures and an arrivals sensor in the
[departures format](https://github.com/jesmak/departures-card/blob/main/docs/departures-format.md), as a station's
are, whose state is the time of the next ship to leave, or to arrive that hasn't come in. Each ship has its name and
the port it goes to or comes from as its `headsign`, such as `Example Star · Hamburg`, its berth as its `platform` and
its harbour as `harbour`. A passenger ship or ferry is a `ferry`, every other a `ship`. Its time is the one its agent
or the port announced, often weeks ahead, so it isn't marked live. Once the ship has come in or left, its actual time
takes over, and an arrival is marked `arrived`. A departure is listed until a minute past its time, and an arrival half
an hour past it, with the latest two that have come in listed besides the count. A ship more than half an hour past
its announced arrival with no word of it is no longer listed. Ships are found from half a day back to a week ahead.

The periods and the ships aren't stored in the recorder.

## Actions

### `digitraffic_live.get_train_composition`

Returns a train's cars and services as detail rows. The map feed card calls it when a train is selected.

| Field            | Description                               |
| ---------------- | ----------------------------------------- |
| `departure_date` | The date the train left its first station |
| `train_number`   | For example `8` for IC 8                  |

## Road conditions card

<p>
<img src="https://raw.githubusercontent.com/jesmak/digitraffic_live/main/docs/images/road-conditions-stations-light.png#gh-light-mode-only" width="400" alt="Three road weather stations as rows, each with its grip condition, road temperature, road surface, wind and a small meter, two with a road weather warning, one of them very slippery with freezing rain">
<img src="https://raw.githubusercontent.com/jesmak/digitraffic_live/main/docs/images/road-conditions-stations-dark.png#gh-dark-mode-only" width="400" alt="Three road weather stations as rows, each with its grip condition, road temperature, road surface, wind and a small meter, two with a road weather warning, one of them very slippery with freezing rain">
<img src="https://raw.githubusercontent.com/jesmak/digitraffic_live/main/docs/images/road-conditions-one-station-light.png#gh-light-mode-only" width="400" alt="One road weather station in good winter conditions, four of six parts of the meter lit in amber, with a road weather warning and six tiles for its temperatures, snow on the road, wind with gusts, snowfall and visibility">
<img src="https://raw.githubusercontent.com/jesmak/digitraffic_live/main/docs/images/road-conditions-one-station-dark.png#gh-dark-mode-only" width="400" alt="One road weather station in good winter conditions, four of six parts of the meter lit in amber, with a road weather warning and six tiles for its temperatures, snow on the road, wind with gusts, snowfall and visibility">
<img src="https://raw.githubusercontent.com/jesmak/digitraffic_live/main/docs/images/road-conditions-line-light.png#gh-light-mode-only" width="400" alt="The card as a single line naming the station with the least grip, very slippery at -0.4 °C, and two stations with a road weather warning">
<img src="https://raw.githubusercontent.com/jesmak/digitraffic_live/main/docs/images/road-conditions-line-dark.png#gh-dark-mode-only" width="400" alt="The card as a single line naming the station with the least grip, very slippery at -0.4 °C, and two stations with a road weather warning">
</p>

The integration comes with a dashboard card for its road weather stations. It shows how much grip the road has, with
the road weather warning, the road and air temperature, the road surface, wind, precipitation and visibility. You pick
stations, and the card finds their sensors by itself.

The grip on the road is the heart of it. Each station's measured friction is graded into six classes, from very
slippery to good grip, and shown on a meter that lights up to the station's class.

The card has three layouts. As a list, the default, each station is a row with its grade, its warning, its road
temperature and surface, its wind and a small meter, so you can see the roads you drive at a glance before you leave.
As one station, the grade is on a meter across the card, with a tile for each value. As a line, the card is a single
row with the station that has the least grip, its road temperature and how many stations give a warning. Hovering over
it, or tapping it, opens a popup with every station.

The integration serves the card itself and adds it to the dashboards' resources when it starts, so the card is always
the integration's own version. With the resources set in YAML (`resource_mode: yaml`), it can't add or update
itself, and the log says which line to add, change or remove.

### Card options

The card has a visual editor. Add **Road conditions** from the card picker and choose the stations, which the picker
offers only road weather stations for. The options can also be written by hand.

| Name         | Type    | Description                                                                                                                                                                                                                       | Default                             |
| ------------ | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `type`       | string  | `custom:road-conditions-card`                                                                                                                                                                                                     | required                            |
| `stations`   | list    | Road weather stations, as device ids or objects with a name                                                                                                                                                                       | required                            |
| `layout`     | string  | `list` for a row per station, `station` for one station with its tiles, or `line` for a single row with the station that has the least grip                                                                                       | `list`                              |
| `title`      | string  | The list's title. A space leaves it out, and with `icon: ""` too the list has no header                                                                                                                                           | Road conditions, in Finnish Ajokeli |
| `icon`       | string  | The icon before the title or the station's name, and at the start of the line. `""` is no icon                                                                                                                                    | `mdi:road-variant`                  |
| `icon_color` | boolean | Colours the icon by the grip, in the list and on the line by the station with the least grip. With `grip` hidden the icon has no colour                                                                                           | `true`                              |
| `hide`       | list    | What the card leaves out, of `grip`, `road_warning`, `road_temperature`, `air_temperature`, `road_surface`, `wind`, `precipitation` and `visibility`, for every station on the card ([What the card shows](#what-the-card-shows)) | nothing                             |
| `list_rows`  | number  | The list's greatest height in rows of a sections view, 1 or more, while the card's height follows its content ([Sizes](#sizes)). A longer list scrolls                                                                            | `5`                                 |

Each item of `stations` is a device id, or an object with these keys:

| Name     | Type   | Description                                                                                              |
| -------- | ------ | -------------------------------------------------------------------------------------------------------- |
| `device` | string | The road weather station's device                                                                        |
| `name`   | string | Replaces the station's own name, which is long, such as "Road 9 Hillside" for "Road 9 Example, Hillside" |

#### Options set in YAML only

These hold the list to a height where a sections view's layout tab can't, such as in a masonry or panel view or a
stack. One station and the line keep their own heights and leave them out.

| Name             | Type    | Description                                                                                                                                        | Default |
| ---------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `rows`           | number  | Holds the card to this many rows of a sections view, 3 or more, where there is no layout tab to do it. Rows set in the layout tab are used instead |         |
| `height`         | number  | Holds the card to this many pixels instead, 184 or more, for a dashboard fitted by the pixel. `rows` is used instead when both are set             |         |
| `hide_scrollbar` | boolean | Hides the list's scrollbar. The list still fades at the edge where it runs on                                                                      | `false` |

### What the card shows

- **The grip condition** in words, the friction coefficient µ next to it, and the meter. The meter's six parts each
  have their own colour, from red for very slippery to green for good grip. The parts up to the station's class are
  lit in that class's colour, and the rest stay faint in their own. The grip classes and their limits are in
  [Grip condition](#grip-condition).
- **The road weather warning**, when the station gives one.
- **Road and air temperature, road surface and wind.** Gusts are shown in brackets after the mean wind when they
  are at least 3 m/s stronger, whichever unit the wind sensors show.
- **Precipitation** as a weather icon and a short word, such as snow, sleet or drizzle. The full description and the
  amount in mm/h are in its tooltip. Freezing drizzle, freezing rain and heavy precipitation are shown in the warning
  colour.
- **Visibility.**

In the list, a station's row has its name and grade, then its warning, road temperature and road surface, then its
wind with the small meter, and freezing or heavy precipitation when there is some. A value that doesn't fit is cut
short, or left out when too little of it would show, and hovering over the line shows all of them. Tapping a row opens
the station's grip condition, or its road temperature when it has no grip sensor.

One station has its name and warning at the top, the grade on the meter across the card, and a tile for each of the six
values. A tile whose sensor has no reading shows a dash. Tapping a tile opens its sensor, the grade opens the grip
condition and the warning the road weather warning.

The line names the station with the least grip, or the first with readings when none has a grip sensor, with its grade,
its road temperature and the number of stations that give a warning. Hovering over them, or tapping them, opens a popup
with each station's grade, road temperature, wind and warning.

A station without a grip sensor has no grade or meter. When none of a station's sensors has a reading, such as when
the integration can't reach the station, the card says so.

`hide` leaves out what the card shows of every station, such as what your stations never measure. The list and the
line offer only what they show, as the list has no air temperature or visibility and the line only the grip, the
warning, the road temperature and the wind. A row in the list loses a line that `hide` leaves empty, and is that much
lower. One station goes without its tiles and, with `grip`, without its grade and meter.

### Sizes

In a sections view each layout takes a whole section, which is also its greatest width. The list can be made as narrow
as three quarters of the section, and the line as narrow as half of it. One station always takes the whole section.

Left to itself, the list is as tall as its stations, up to `list_rows` rows of a sections view, five by default, and
scrolls past that. The card ends on a whole row. A station's row gives up a little of its room before the card takes
another row, and takes some back where the card has room to spare. Held to rows, by the layout tab of a sections view
or by `rows` where there is none, the card is that tall whatever it lists, and the list scrolls in the room it has.
`height` holds it in pixels instead. It can be held to 3 rows at the least.

The line is one row. One station's rows follow from what `hide` leaves, as its tiles go three to a line:

| What it shows                  | Rows |
| ------------------------------ | ---- |
| The grade and 4 to 6 tiles     | 4    |
| The grade and 1 to 3 tiles     | 3    |
| 4 to 6 tiles without the grade | 3    |
| 1 to 3 tiles without the grade | 2    |

Four tiles go two to a line, and of five the last two are wider.

<img src="https://raw.githubusercontent.com/jesmak/digitraffic_live/main/docs/images/road-conditions-trimmed-light.png#gh-light-mode-only" width="400" alt="One station without its grade and road surface, three rows high, with five tiles, the last two wider">
<img src="https://raw.githubusercontent.com/jesmak/digitraffic_live/main/docs/images/road-conditions-trimmed-dark.png#gh-dark-mode-only" width="400" alt="One station without its grade and road surface, three rows high, with five tiles, the last two wider">

### Colours

The meter's colours can be changed in a theme:

| Variable                                | Default                      |
| --------------------------------------- | ---------------------------- |
| `--road-conditions-very-slippery-color` | `--error-color`, `#db4437`   |
| `--road-conditions-slippery-color`      | `#f4511e`                    |
| `--road-conditions-fair-winter-color`   | `#fb8c00`                    |
| `--road-conditions-good-winter-color`   | `#ffb300`                    |
| `--road-conditions-fair-color`          | `#9ccc65`                    |
| `--road-conditions-good-color`          | `--success-color`, `#43a047` |

## Road cameras card

The integration's other dashboard card shows the newest pictures of the weather cameras you choose, in a grid, with one
timeline under them. Dragging the timeline takes every picture back to the same moment of the last 24 hours, so you
see when the snow began and whether the road has been ploughed. Play runs through the day, and **Now** returns to the
newest pictures. Left in the past, the card returns to them by itself in five minutes.

Tapping a picture enlarges it in the grid's place, with the camera's other views as buttons under it, whether or not they
are on the card. Tapping it again, the button in its corner or Esc brings the grid back. The card's height stays the
same.

The stronger stretch on the timeline is the time the sun is up at your home. The timeline also moves with the arrow keys,
by an hour with Page Up and Page Down, and to its ends with Home and End.

A picture more than an hour and a half old shows its age. A camera that has sent nothing for 24 hours says it has no new
pictures.

### Where the pictures come from

The newest pictures come through Home Assistant. Digitraffic keeps the pictures of the last 24 hours, one about every ten
minutes. The integration fetches the list of them only when someone uses the timeline or enlarges a picture, and the
browser loads the pictures straight from `weathercam.digitraffic.fi`, so Fintraffic sees the browser's IP address. The
browser doesn't tell it the address you open Home Assistant at. The pictures are loaded small, about 16 kB each, and an
enlarged one in full once the timeline stops.

### Road cameras card options

The card has a visual editor with every option. Add **Road cameras** from the card picker and choose the pictures, of
which the picker offers only this integration's.

| Name       | Type   | Description                                                                             | Default                              |
| ---------- | ------ | --------------------------------------------------------------------------------------- | ------------------------------------ |
| `type`     | string | `custom:road-cameras-card`                                                              | required                             |
| `entities` | list   | The weather cameras' image entities, as entity ids or objects with a name               | required                             |
| `title`    | string | The card's title. A space leaves it out, and with `icon: ""` too the card has no header | Road cameras, in Finnish Kelikamerat |
| `icon`     | string | The icon before the title. `""` is no icon                                              | `mdi:cctv`                           |

Each item of `entities` is an entity id, or an object with these keys:

| Name     | Type   | Description                                                                                                                                                                                        |
| -------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `entity` | string | A weather camera's image entity                                                                                                                                                                    |
| `name`   | string | The name on the picture. Left out, it is the camera's, the view's, or both, whichever tells the picture from the others on the card, without the road and the town when all the cameras share them |

One picture is shown enlarged, two are one under the other, and more are two to a line. The card takes a whole section
of a sections view, and its height follows from the number of pictures:

| Pictures | Rows | Rows without a header |
| -------- | ---- | --------------------- |
| 1        | 6    | 5                     |
| 2        | 7    | 7                     |
| 3 or 4   | 6    | 5                     |
| 5 or 6   | 7    | 6                     |
| 7 or 8   | 9    | 8                     |

## Examples

Maps are drawn by [map-feed-card](https://github.com/jesmak/map-feed-card), whose README has examples. Entity IDs are made from the station or camera name and Home Assistant's language, so
check yours on the device's page.

### A road weather station

The [road conditions card](#road-conditions-card) finds a station's sensors by itself, so it needs only the
station's device. Device ids are easiest to pick in the card's visual editor:

```yaml
type: custom:road-conditions-card
layout: station
stations:
  - device: 0123456789abcdef0123456789abcdef
    name: Road 9 Hillside
```

A station that has no grip or road surface sensor, without them, so the card is a row lower:

```yaml
type: custom:road-conditions-card
layout: station
hide:
  - grip
  - road_surface
stations:
  - 3123456789abcdef0123456789abcdef
```

The roads to work, a row each:

```yaml
type: custom:road-conditions-card
title: Road conditions
stations:
  - device: 0123456789abcdef0123456789abcdef
    name: Road 12 Lakeview
  - device: 1123456789abcdef0123456789abcdef
    name: Road 9 Hillside
  - device: 2123456789abcdef0123456789abcdef
    name: Road 3 Riverbend
```

The same roads as one line, which names the slipperiest:

```yaml
type: custom:road-conditions-card
layout: line
stations:
  - 0123456789abcdef0123456789abcdef
  - 1123456789abcdef0123456789abcdef
  - 2123456789abcdef0123456789abcdef
```

Home Assistant's own cards work too:

```yaml
type: entities
title: Road 9 Hillside
entities:
  - sensor.road_9_example_hillside_grip_condition
  - sensor.road_9_example_hillside_road_temperature
  - sensor.road_9_example_hillside_road_surface
  - sensor.road_9_example_hillside_precipitation_type
  - sensor.road_9_example_hillside_road_weather_warning
```

### Station departures

```yaml
type: custom:departures-card
entities:
  - entity: sensor.trains_tampere_helsinki
    subtitle: to Helsinki
```

A station's departures and arrivals as one list, by time:

```yaml
type: custom:departures-card
combine: true
entities:
  - sensor.trains_tampere
  - sensor.trains_tampere_arrivals
```

### A port

A port's ships both ways as one list:

```yaml
type: custom:departures-card
combine: true
entities:
  - sensor.kotka_departures
  - sensor.kotka_arrivals
```

### Weather cameras

The [road cameras card](#road-cameras-card) with the views of two cameras:

```yaml
type: custom:road-cameras-card
entities:
  - entity: image.road_9_example_hillside_towards_example
    name: Hillside, west
  - entity: image.road_9_example_hillside_towards_sample
    name: Hillside, east
  - entity: image.road_12_example_lakeview_towards_example
    name: Lakeview
```

Home Assistant's own cards work too, with only the newest pictures. In a sections view, `columns: 6` puts two cards side
by side:

```yaml
type: grid
cards:
  - type: picture-entity
    entity: image.road_9_example_hillside_towards_example
    name: Road 9 Hillside
    show_state: false
    fit_mode: cover
    grid_options:
      columns: 6
  - type: picture-entity
    entity: image.road_9_example_hillside_towards_sample
    name: Road 9 Hillside
    show_state: false
    fit_mode: cover
    grid_options:
      columns: 6
```

## Upgrading from 1.6

The integration needs nothing. A road conditions card with `height_mode`, `max_height`, `row_step` or
`scroll_indicator` shows an error that names them until they are removed.

- **A card with one station** showed that station's own view. It is now a list of one row, unless `layout: station`
  is added.
- **`height_mode: max` with `max_height`** becomes `list_rows`, the list's greatest height in rows of 64 pixels. The
  card still follows its content.
- **`height_mode: fixed` with `height`** keeps its `height`, from 184 pixels up, once `height_mode` is removed. Rows in
  the layout tab of a sections view, or `rows` elsewhere, do the same in whole rows, where a row is 64 pixels less the
  last one's 8. A `height` alone was already `fixed`, and carries over as it is.
- **`row_step`** has nothing in its place. The card ends on whole rows.
- **`scroll_indicator: fade`** becomes `hide_scrollbar: true`. The other two values have nothing in their place, as the
  list now always fades its edge and shows its scrollbar.

A list's rows have the road weather warning, and every text keeps to one line rather than wrapping. The list has a title
and a road before it, in the colour of the least grip. A `title` of a space and `icon: ""` leave them out, and
`icon_color: false` leaves out only the colour.

## Upgrading from the separate road conditions card

The road conditions card used to be a repository of its own, Road conditions card. It now comes with the integration,
and the separate repository has been removed. If you installed it, remove it in the Marketplace, and check that its resource
(`/local/community/road-conditions-card/…`) is gone from Settings › Dashboards › Resources. Until it is, the log warns about
it at every start. Your dashboards need no changes, as the card's type stays `custom:road-conditions-card`.

## Data

Traffic data: [Fintraffic / digitraffic.fi](https://www.digitraffic.fi/), licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Nautical warnings: [Traficom](https://www.traficom.fi/)'s open WFS service, licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Each fetch asks for the whole country's warnings, a few
tens of kilobytes, and keeps those that touch the feed's area.

The water restriction areas come from [Väylävirasto](https://vayla.fi/)'s open WFS service, licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Each fetch asks for the areas around the feed's area.
The areas are standing decisions that rarely change, so an hourly fetch is plenty.

A port's restrictions and suspensions come from winter navigation, one request for every port. Its ships come from
the port call service, two requests per update, which are a few hundred kilobytes for a busy port such as Helsinki.
The ports' names are looked up once a day from the port call service's list of locations, which is about five
megabytes. The names are as that list spells them, some in two languages, such as "Mariehamn (Maarianhamina)".

Requests carry a `Digitraffic-User` header with the integration's name and version, as Digitraffic asks. It
contains no personal information. AIS only shows vessels that transmit it, which leaves out most small leisure
boats.

Keep areas to what a map shows at once, a radius of a few tens of kilometres. A 200 km traffic message or maintenance
feed is several hundred kilobytes, which Home Assistant sends to every open dashboard on each update. Weather station
and camera feeds look up each station's details once a day, one request per station.

Traffic messages are published in Finnish only. Their labels and the restriction and work types are written in the
integration's language. Road geometries are simplified to keep the feeds small.

## Translating

The integration's own texts are in two places. `translations/<language>.json` has Home Assistant's UI, and
`texts/<language>.json` the texts written into feeds. To add a language, copy both `en.json` files to the new
language's code, translate the values, and add the code to `LANGUAGES` in `const.py`. The tests check that every
language has the same keys and placeholders as English. Names of stations, places and traffic messages come from
Digitraffic as they are.

The cards' texts are in `frontend/src/localize/languages/`, one JSON file per language, with the road cameras card's own
under `cameras`. The cards find a new file by themselves and use it when Home Assistant is set to that language. A text
left out falls back to
English. A file may name a region, such as `pt-br.json`. It is used for `pt-BR`, falling back to a file for the
language alone (`pt.json`), and then to English. The sensors' states, such as the grip condition and the road surface,
come from the integration's own translations.

## Development

Requires Python 3.14.

```
python3.14 -m venv .venv
.venv/bin/pip install -r requirements_test.txt
.venv/bin/pytest
.venv/bin/ruff check .
```

The cards are in `frontend/` and require Node 22.13 or newer:

```
cd frontend
npm install
npm run check
```

`npm run check` typechecks, lints, checks formatting, runs the tests and builds a file for each card in
`custom_components/digitraffic_live/www/`, which are the files the integration serves and are committed to the
repository. The cards carry the integration's version from `manifest.json`. To have git refuse a commit whose built
cards don't match `frontend/`, run `git config core.hooksPath .githooks` once.

| Path                                                                                                       | What it contains                                                                                |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `__init__.py`                                                                                              | Setup: one coordinator per feed                                                                 |
| `config_flow.py`                                                                                           | The integration, feed, railway station, port, road weather station and camera forms             |
| `coordinator.py`                                                                                           | Fetching feeds, and data shared between feeds                                                   |
| `sensor.py`                                                                                                | The feed, railway station, port and road weather station sensors                                |
| `binary_sensor.py`                                                                                         | A port's suspension                                                                             |
| `image.py`                                                                                                 | Weather camera image entities                                                                   |
| `ships.py`, `trains.py`                                                                                    | Interpreting Digitraffic data and building feed items                                           |
| `trails.py`, `ship_trails.py`                                                                              | The trails behind ships and trains, and keeping the ships' over a restart                       |
| `station_departures.py`                                                                                    | Railway station departures and arrivals in the departures format                                |
| `ports.py`                                                                                                 | A port's winter navigation restrictions and suspensions, and its calls in the departures format |
| `traffic_messages.py`, `maintenance.py`, `road_conditions.py`, `weather_stations.py`, `weather_cameras.py` | The same for road data                                                                          |
| `geo.py`                                                                                                   | Areas, geometry tests and line simplification                                                   |
| `cache.py`                                                                                                 | Caching station details                                                                         |
| `feed.py`                                                                                                  | Map Feed format building blocks                                                                 |
| `nautical_warnings.py`                                                                                     | The same for Traficom's nautical warnings                                                       |
| `water_restrictions.py`                                                                                    | The same for Väylävirasto's water restriction areas                                             |
| `api.py`                                                                                                   | HTTP client for Digitraffic and for Traficom's and Väylävirasto's WFS                           |
| `services.py`                                                                                              | The composition action                                                                          |
| `websocket.py`                                                                                             | The command the road cameras card asks a camera's earlier pictures with                         |
| `texts.py`, `texts/<language>.json`                                                                        | Texts written into feeds                                                                        |
| `translations/<language>.json`                                                                             | Home Assistant UI texts                                                                         |
| `card.py`, `www/`                                                                                          | Serving the cards and adding them to the dashboards' resources                                  |
| `frontend/`                                                                                                | The cards' source, tests and build                                                              |
| `docs/screenshots.json`                                                                                    | The made-up data the README's screenshots are taken from                                        |

## Contributing

Pull requests are welcome. Open them against the `dev` branch, where the work for the next release is collected.
`main` holds the latest release and moves only when a new one is made, so this README always describes the released
version.

## Support

Hey dude! Help me out for a couple of :beers: or a :coffee:!

<a href="https://www.buymeacoffee.com/jesmak"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-black.png" height="40" alt="Buy me a coffee"></a>

## Thanks

The road conditions card's weather icons are from [Weather Icons](https://erikflowers.github.io/weather-icons/) by
Erik Flowers.

## License

MIT, see [LICENSE](LICENSE). The road conditions card's weather icons are under the SIL Open Font License 1.1, see
[LICENSE-weather-icons](LICENSE-weather-icons).

[releases-shield]: https://img.shields.io/github/release/jesmak/digitraffic_live.svg?style=for-the-badge
[release-date-shield]: https://img.shields.io/github/release-date/jesmak/digitraffic_live?style=for-the-badge
[releases]: https://github.com/jesmak/digitraffic_live/releases
[downloads-shield]: https://img.shields.io/github/downloads/jesmak/digitraffic_live/total.svg?style=for-the-badge
[marketplace-shield]: https://img.shields.io/badge/Marketplace-Default-green.svg?style=for-the-badge
[marketplace]: https://my.home-assistant.io/redirect/marketplace_repository/?owner=jesmak&repository=digitraffic_live&category=integration
[license-shield]: https://img.shields.io/github/license/jesmak/digitraffic_live.svg?style=for-the-badge
