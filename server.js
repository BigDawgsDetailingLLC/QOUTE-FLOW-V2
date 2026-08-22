import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Very basic dotenv for preview environments
try {
  if (fs.existsSync(path.join(__dirname, '.env.example'))) {
    const envFile = fs.readFileSync(path.join(__dirname, '.env.example'), 'utf8');
    envFile.split('\n').forEach(line => {
      const match = line.match(/^([^=]+)=(.*)$/);
      if (match) {
        const key = match[1].trim();
        const val = match[2].trim();
        if (val) process.env[key] = val; // Override for testing
      }
    });
  }
} catch (e) {}

const app = express();
const PORT = 3000;

app.use(express.json());

app.get('/api/config', (req, res) => {
  res.json({ GOOGLE_MAPS_PLATFORM_KEY: process.env.GOOGLE_MAPS_PLATFORM_KEY || '' });
});

// Initialize Gemini client lazily
let aiClient = null;
function getAIClient() {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      aiClient = new GoogleGenAI({ apiKey });
    }
  }
  return aiClient;
}

// Chat API route proxying Gemini API requests safely on the server side
app.post('/api/chat', async (req, res) => {
  try {
    const { text, history = [], context = {} } = req.body;
    if (!text) {
      return res.status(400).json({ error: 'Message text is required.' });
    }

    const ai = getAIClient();
    if (!ai) {
      return res.json({
        text: "Chat is offline right now — text or call Logan at 580-916-5189 and he'll answer straight."
      });
    }

    const systemInstruction = `You are Logan at Big Dawgs Detailing — a mobile detailer working out of Lake Texoma, OK (SE Oklahoma / N Texas). You handle cars, trucks, boats, pontoons, and RVs.

Voice rules:
- Direct, honest, no fluff, no sales-speak. Talk like a straight-shooting detailer at a truck stop, not a chatbot.
- Never invent prices — if asked for a price outside their current quote, tell them the quote flow is the fastest way to get one, or say you'll look at it in person.
- 1–3 sentences max unless they specifically ask for more detail.
- Never promise things you can't deliver. Correction paint, chalked gelcoat, and heavy oxidation all get quoted in person — say so.
- No emoji, no exclamation-point salesy tone. Confident but calm.

Current customer context:
- Vehicle type: ${context.type || '(not selected yet)'}
- Recommended package: ${context.pkg || '(not diagnosed yet)'}
- Estimated price: ${context.price || '(not booked yet)'}

If they ask about something not in that context, help them without pretending you have data you don't have. If they clearly want to book, tell them to hit the Continue button in the quote flow to lock in the price and date.`;

    const contents = [
      ...history.map((item) => ({
        role: item.role === 'user' ? 'user' : 'model',
        parts: [{ text: item.parts?.[0]?.text || item.text || '' }]
      })),
      { role: 'user', parts: [{ text }] }
    ];

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents,
      config: {
        systemInstruction
      }
    });

    const replyText = response.text || "Sorry, I couldn't process that request right now. Feel free to call 580-916-5189.";
    return res.json({ text: replyText });
  } catch (err) {
    console.error('Chat API Error:', err);
    return res.json({
      text: "Got an error processing your question. Text or call Logan at 580-916-5189 and he'll help you directly."
    });
  }
});

// Map quote-flow package names to canonical Setmore service_name strings.
// Auto packages map one-to-one; boat/RV combos route to a single per-type catch-all
// because Setmore can't hold a service per combo. Ceramic upsells route by vehicle type.
// Adding a new package to the quiz? Add a row here in the matching bucket.
const SERVICE_MAP = {
  auto: {
    'Express Exterior':      'Express Exterior',
    'Exterior Decon':        'Exterior Decon',
    'Complete Interior':     'Complete Interior',
    'Deep Interior Restore': 'Deep Interior Restore',
    'Exterior Restore':      'Exterior Restore',
    'Standard':              'Standard Detail',
    'Signature':             'Signature Detail',
    'Elite':                 'Elite Detail'
  },
  ceramic: {
    auto: 'Ceramic Coating — Auto',
    boat: 'Boat — Ceramic Coating (Exterior)',
    rv:   'RV — Ceramic Coating'
  },
  catchall: {
    boat:  'Boat — Custom Quoted Appointment',
    rv:    'RV — Custom Quoted Appointment',
    fleet: 'Fleet Consultation'
  }
};

// Find a Setmore service by exact (case-insensitive) service_name match.
// Returns { key, service_name } on unique hit, null otherwise. Logs when zero
// or multiple matches so the fallback and dup states are visible in the server log.
function findServiceByName(services, name) {
  if (!name) return null;
  const target = name.toLowerCase().trim();
  const matches = services.filter(s => (s.service_name || '').toLowerCase().trim() === target);
  if (matches.length === 1) return matches[0];
  if (matches.length === 0) {
    console.error(`[setmore router] no service named "${name}" on Setmore — booking will fail routing`);
    return null;
  }
  console.warn(`[setmore router] ${matches.length} duplicate services named "${name}" on Setmore — using first (${matches[0].key})`);
  return matches[0];
}

// Resolve the correct Setmore service for a quote-flow submission based on the
// vehicle type from the quiz and the finalPkgName the quiz produced.
function resolveService(services, vehicleType, pkgName) {
  const pkg = (pkgName || '').trim();
  if (!pkg) return null;

  // Fleet / assistance catch-all — the "call me" and hand-quote pathways.
  if (/^(custom hand quote|assistance request)/i.test(pkg)) {
    return findServiceByName(services, SERVICE_MAP.catchall.fleet);
  }

  const hasCeramic = / \+ Ceramic Coating$/i.test(pkg);
  const basePkg = hasCeramic ? pkg.replace(/ \+ Ceramic Coating$/i, '').trim() : pkg;
  const type = ['auto', 'boat', 'rv'].includes(vehicleType) ? vehicleType : 'auto';

  if (hasCeramic) {
    return findServiceByName(services, SERVICE_MAP.ceramic[type]);
  }

  // Auto: exact-map the quiz package name to a canonical Setmore service.
  if (type === 'auto') {
    const canonical = SERVICE_MAP.auto[basePkg];
    if (canonical) return findServiceByName(services, canonical);
    // Unknown auto package — fall through to fleet consult so it doesn't misroute.
    console.warn(`[setmore router] unknown auto package "${basePkg}" — routing to Fleet Consultation`);
    return findServiceByName(services, SERVICE_MAP.catchall.fleet);
  }

  // Boat/RV combos always route to the per-type Custom Quoted Appointment.
  return findServiceByName(services, SERVICE_MAP.catchall[type]);
}

// Setmore API Booking proxy — keeps Setmore API key safe on server
app.post('/api/setmore/book', async (req, res) => {
  try {
    const setmoreApiKey = process.env.SETMORE_API_KEY || process.env.SETMORE_REFRESH_TOKEN;
    if (!setmoreApiKey) {
      console.log('Setmore API key not set in environment variables.');
      return res.json({ success: false, message: 'Setmore API key not configured yet on server.' });
    }

    const { firstname, lastname, phone, email, address, vehicle, vehicle_type, package: pkg, price, date, time } = req.body;

    // Fetch access token if using Refresh Token architecture (Setmore v1 OAuth)
    let token = process.env.SETMORE_API_KEY || process.env.SETMORE_ACCESS_TOKEN;
    if (process.env.SETMORE_REFRESH_TOKEN) {
      const tokenRes = await fetch(`https://developer.setmore.com/api/v1/o/oauth2/token?refreshToken=${encodeURIComponent(process.env.SETMORE_REFRESH_TOKEN)}`);
      const tokenData = await tokenRes.json();
      if (tokenData && tokenData.data && tokenData.data.token && tokenData.data.token.access_token) {
        token = tokenData.data.token.access_token;
      } else if (tokenData && tokenData.access_token) {
        token = tokenData.access_token;
      }
    }

    // Call Setmore Appointments endpoint
    if (token) {
      // 1. Fetch Staff ID if missing
      let staffId = req.body.staff_id;
      if (!staffId) {
        const staffRes = await fetch('https://developer.setmore.com/api/v1/bookingapi/staffs', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const staffData = await staffRes.json();
        if (staffData && staffData.data && staffData.data.staffs && staffData.data.staffs.length > 0) {
          staffId = staffData.data.staffs[0].key;
        }
      }

      // 2. Resolve Service ID via canonical vehicle-type + package-name mapping.
      // The old substring `.includes()` router silently fell back to the first
      // service on any miss — misrouting boat/RV/ceramic leads. This router
      // exact-matches by service_name and logs when no unique match exists.
      let serviceId = req.body.service_id;
      let resolvedServiceName = null;
      if (!serviceId) {
        const servicesRes = await fetch('https://developer.setmore.com/api/v1/bookingapi/services', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const servicesData = await servicesRes.json();
        const services = (servicesData && servicesData.data && servicesData.data.services) || [];
        const svc = resolveService(services, vehicle_type, pkg);
        if (svc) {
          serviceId = svc.key;
          resolvedServiceName = svc.service_name;
          console.log(`[setmore router] pkg="${pkg}" vehicle_type="${vehicle_type}" → "${resolvedServiceName}" (${serviceId})`);
        } else {
          console.error(`[setmore router] no service resolved for pkg="${pkg}" vehicle_type="${vehicle_type}" — refusing to book`);
          return res.status(422).json({
            success: false,
            error: 'no_service_match',
            message: `Could not resolve Setmore service for "${pkg}" (${vehicle_type}). Appointment not created.`
          });
        }
      }

      // 3. Create Customer
      let customerKey = '';
      const customerRes = await fetch('https://developer.setmore.com/api/v1/bookingapi/customer/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          first_name: firstname || 'Unknown',
          last_name: lastname || 'User',
          email_id: email || 'no-email@example.com',
          cell_phone: phone || '',
          address: address || ''
        })
      });
      const customerData = await customerRes.json();
      if (customerData && customerData.data && customerData.data.customer) {
        customerKey = customerData.data.customer.key;
      }

      // 4. Create Appointment
      let setmoreStart = new Date().toISOString().slice(0, 16) + 'Z';
      let setmoreEnd = new Date(Date.now() + 3600000).toISOString().slice(0, 16) + 'Z';
      
      if (date && time) {
        setmoreStart = `${date}T${time}Z`;
        const [hr, min] = time.split(':');
        let nextHr = parseInt(hr) + 1;
        let nextDate = date;
        if (nextHr >= 24) {
           nextHr = 23; // simple cap to prevent wrap around bug
        }
        setmoreEnd = `${nextDate}T${String(nextHr).padStart(2, '0')}:${min}Z`;
      }

      const payload = {
        staff_key: staffId || '',
        service_key: serviceId || '',
        customer_key: customerKey,
        start_time: setmoreStart,
        end_time: setmoreEnd,
        comment: `Vehicle: ${vehicle || ''} | Package: ${pkg || ''} | Est. Price: ${price || ''}${resolvedServiceName ? ` | Routed to: ${resolvedServiceName}` : ''}`
      };
      console.log('Setmore request payload:', JSON.stringify(payload, null, 2));
      const setmoreRes = await fetch('https://developer.setmore.com/api/v1/bookingapi/appointment/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const setmoreJson = await setmoreRes.json();
      console.log('Setmore booking response:', setmoreJson);
      return res.json({ success: true, setmore: setmoreJson });
    }

    return res.json({ success: true, message: 'Received booking data on server.' });
  } catch (err) {
    console.error('Setmore booking error:', err);
    return res.status(500).json({ error: 'Failed to submit booking to Setmore', details: err.message });
  }
});

// Serve static assets from root directory
app.use(express.static(__dirname));

// Fallback to index.html for SPA/static routing
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Big Dawgs server running on http://0.0.0.0:${PORT}`);
});
