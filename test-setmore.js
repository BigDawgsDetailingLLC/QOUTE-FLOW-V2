import fetch from 'node-fetch';
import fs from 'fs';

let token = '';
if (fs.existsSync('.env.example')) {
  const envFile = fs.readFileSync('.env.example', 'utf8');
  envFile.split('\n').forEach(line => {
    const match = line.match(/^([^=]+)=(.*)$/);
    if (match) {
      if (match[1].trim() === 'SETMORE_API_KEY') token = match[2].trim();
      if (match[1].trim() === 'SETMORE_REFRESH_TOKEN') process.env.SETMORE_REFRESH_TOKEN = match[2].trim();
    }
  });
}

async function run() {
  const tokenRes = await fetch(`https://developer.setmore.com/api/v1/o/oauth2/token?refreshToken=${process.env.SETMORE_REFRESH_TOKEN}`);
  const tokenData = await tokenRes.json();
  if (tokenData && tokenData.data && tokenData.data.token && tokenData.data.token.access_token) {
    token = tokenData.data.token.access_token;
  }
  
  // Create customer
  const customerRes = await fetch('https://developer.setmore.com/api/v1/bookingapi/customer/create', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      first_name: "Test", last_name: "User", email_id: "test@test.com", cell_phone: "555-555-5555"
    })
  });
  const customerData = await customerRes.json();
  console.log("Customer:", customerData);

  if (customerData.data && customerData.data.customer) {
     const customerKey = customerData.data.customer.key;
     
     // Create appt
     const apptRes = await fetch('https://developer.setmore.com/api/v1/bookingapi/appointment/create', {
       method: 'POST',
       headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
       body: JSON.stringify({
         staff_key: "5274bbf1-2960-4f01-9a0d-947e816ce6a4",
         service_key: "b65e00c4-39c9-4ddd-ac07-a149df371d53",
         customer_key: customerKey,
         start_time: "2026-08-11T08:42Z",
         end_time: "2026-08-11T09:42Z",
         comment: "Test Appt"
       })
     });
     console.log("Appt:", await apptRes.json());
  }
}
run();
