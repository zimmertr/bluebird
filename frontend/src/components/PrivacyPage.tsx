import PageShell, { Section } from './PageShell'
import ContactBody from './ContactBody'
import DataSourceList from './DataSourceList'
import { LINK, PROSE } from '../styles'

// The public privacy policy: the address you can paste into an email, hand to
// a data provider, or put in a form that asks for one. Terms live at /terms,
// because the systems that ask for these ask for them separately.
//
// Keep this copy honest. It is a promise to users, not documentation, and it
// goes stale from behavior changes made in files nobody thinks to connect to
// it: #169 added rate limiting keyed on client address, which quietly
// falsified "logs are used only for debugging" until it was rewritten here.
// Anything that changes what Bluebird Forecast does with a request changes this file
// too, and legal.test.ts reads each claim here against the code that makes it
// true, so the change that falsifies one fails there.
export default function PrivacyPage() {
  return (
    <PageShell heading="Privacy" subtitle="What Bluebird Forecast does with your data">
      <div className="space-y-4">
        <p className={PROSE.body}>
          Bluebird Forecast is free to use. There are no ads, no paid tiers, and nothing to sign up for.
          It has no accounts, no sign-in, and no tracking. There are no analytics scripts, no
          advertising, and no cookies used to follow you.
        </p>

        <ul className={`${PROSE.body} space-y-3`}>
          <li>
            <span className={PROSE.strong}>Your location</span> is only requested when you
            press the locate button on the map, and your browser asks you first. The map then
            centers on where you are, and the page's address records that view, which places you
            to within about 10 meters. Your location then travels with the address, as the next
            two points describe, until you move the map somewhere else.
          </li>
          <li>
            <span className={PROSE.strong}>Your searches</span> go to the Bluebird Forecast
            server so it can find destinations. When you press Analyze, it receives the area you
            draw, the kinds of destination you pick, and the coordinates of any place you paste,
            search for or click on the map, and it checks each destination for nearby fires and
            closures. A coordinate you paste or click goes to the server as soon as it is in the
            box, so it can find the summit it stands on. The server answers that and every
            destination search from its own copy of OpenStreetMap. A place name you type in the
            search box goes to the server too, which looks it up with Nominatim. The trailhead and
            crag markers, and the fire and closure layers, send the server the area on screen.
          </li>
          <li>
            <span className={PROSE.strong}>The page's address</span> holds what is on screen:
            the area, the dates, the places you added and the map view. Your browser sends that
            address to the Bluebird Forecast server when you load the page and with each request
            the page makes to it, and a link you share carries all of it.
          </li>
          <li>
            <span className={PROSE.strong}>Forecasts</span> come to your browser directly from
            Open-Meteo, and the map, the rain radar and the snow layer come directly from their
            providers, so those requests carry your IP address, not the server's. If your browser
            cannot reach Open-Meteo, the analysis stops there, and the server does not fetch
            forecasts for you.
          </li>
          <li>
            <span className={PROSE.strong}>Nothing is stored about you.</span> Searches
            aren't tied to your identity. A place name you search for is kept in the server's
            database for up to 20 minutes with its results, so a repeat search does not ask
            Nominatim again, and nothing records who searched for it. Server logs record your IP
            address with each request to the server's API, and the place names you search for,
            but not the page's address or anything else you enter. They are kept only for
            debugging and are deleted when the server is next updated, typically within days.
            They are never archived or shared. Your address is also counted in the server's
            database to apply rate limits, which is what keeps the free data providers available
            to everyone; each count is deleted within an hour of your last request.
          </li>
          <li>
            <span className={PROSE.strong}>On your device</span>, Bluebird Forecast saves eight
            things and sends none of them anywhere. Your browser's local storage keeps whether you
            dismissed the welcome dialog, whether you chose the light or dark theme, which
            coordinate lists you starred, and how you laid out the results and the map: which views are open, which
            columns show and in what order, how the chart's panels are arranged, whether the
            forecast player shows, how faded each base map is, and whether the map's legend and
            each section of the controls are folded, and the last list of forecast models and limits the server sent, so a visit
            when it cannot be reached still offers them. It also keeps when you agreed to the
            avalanche danger notice, so you are asked again after 30 days.
            Session storage, which ends when you close the
            tab, keeps the forecasts fetched in the last 15 minutes so a reload does not fetch them
            again, and the version of the app that last reloaded itself after an update. So that
            the app still opens when the server cannot be reached, your browser keeps a copy of the
            page itself, which it replaces on every visit. When an analysis or the map finishes
            loading, the app tells the server how it ended and how long it took, with no location
            and nothing that identifies you.
          </li>
          <li>
            <span className={PROSE.strong}>Cloudflare</span> carries every request between your
            browser and the Bluebird Forecast server. It sees your IP address and the full address
            of each request, applies a rate limit of its own, and asks your browser to report
            connections to the site that fail. Its own{' '}
            <a
              href="https://www.cloudflare.com/privacypolicy/"
              target="_blank"
              rel="noreferrer"
              className={LINK}
            >
              privacy policy
            </a>{' '}
            covers what it keeps.
          </li>
        </ul>
      </div>

      <Section id="data" heading="Where your requests go">
        <p className={`${PROSE.body} mb-3`}>
          Bluebird Forecast produces none of this data. It queries these providers, ranks what comes
          back, and shows you the result. Each has its own privacy policy and license. Your
          browser contacts Open-Meteo, OpenFreeMap, Mapterhorn, USGS The National Map, EOX IT
          Services, the Iowa Environmental Mesonet and NOAA NOHRSC itself, so they can see your
          IP address the way any web request lets a server see it. The others are reached through the Bluebird Forecast server or through
          Open-Meteo, and see that address instead of yours.
        </p>
        <DataSourceList />
      </Section>

      <Section id="contact" heading="Contact">
        <ContactBody />
      </Section>

      <p className={`${PROSE.note} mt-6`}>Last updated 18 December 2026.</p>
    </PageShell>
  )
}
