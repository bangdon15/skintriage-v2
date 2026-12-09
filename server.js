require('dotenv').config();
const express = require('express');
const path = require('path');
const {
  handleAdminMode,
  handleCreatePaymentIntent,
  handleConfirmPayment,
  handleStripeWebhook
} = require('./lib/paymentHandlers');

const app = express();
const PORT = process.env.PORT || 3001;

// Raw body must run before express.json() for Stripe webhook signature verification
app.post('/api/stripe-webhook', express.raw({ type: 'application/json' }), (req, res) =>
  handleStripeWebhook(req, res, req.body)
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));

// Mock storage for demo check-in submissions
const submissions = [
  {
    id: 'ST-9482',
    date: '2026-10-24',
    status: 'Reviewed',
    reviewer: 'Sarah Jensen · Senior Visual Specialist',
    triageCategory: 'Routine Visual Log · Periodic Check-In',
    notes: 'Submitted snapshots show even edges and uniform color tone across all angles. Recommended for periodic timeline tracking.'
  },
  {
    id: 'ST-9501',
    date: '2026-10-25',
    status: 'In Review',
    reviewer: 'Michael Chang · Visual Review Specialist',
    triageCategory: 'Priority Visual Review',
    notes: 'Currently moving through our 5-point visual checklist and angle comparison.'
  }
];

// In-memory API
app.post('/api/submit', (req, res) => {
  const newId = 'ST-' + Math.floor(1000 + Math.random() * 9000);
  const newSubmission = {
    id: newId,
    date: new Date().toISOString().split('T')[0],
    status: 'Received',
    reviewer: 'Assigned to Visual Review Specialist',
    triageCategory: 'Pending Visual Review',
    data: req.body
  };
  submissions.push(newSubmission);
  res.json({ success: true, trackingId: newId, message: 'Visual check-in received successfully.' });
});

app.get('/api/track/:id', (req, res) => {
  const found = submissions.find(s => s.id.toUpperCase() === req.params.id.toUpperCase());
  if (found) {
    res.json({ success: true, data: found });
  } else {
    res.status(404).json({ success: false, message: 'No check-in found with this Request ID.' });
  }
});

// Stripe Payment & Demo/Live Mode APIs
app.all('/api/admin/mode', (req, res) => handleAdminMode(req, res));
app.post('/api/create-payment-intent', (req, res) => handleCreatePaymentIntent(req, res));
app.post('/api/confirm-payment', (req, res) => handleConfirmPayment(req, res));

// Clean URLs
app.get('/submit', (req, res) => res.sendFile(path.join(__dirname, 'submit.html')));
app.get('/about', (req, res) => res.sendFile(path.join(__dirname, 'about.html')));
app.get('/for-dermatologists', (req, res) => res.sendFile(path.join(__dirname, 'for-dermatologists.html')));
app.get('/for-employers', (req, res) => res.sendFile(path.join(__dirname, 'for-employers.html')));
app.get('/contact', (req, res) => res.sendFile(path.join(__dirname, 'contact.html')));
app.get('/my-screenings', (req, res) => res.sendFile(path.join(__dirname, 'my-screenings.html')));
app.get('/privacy', (req, res) => res.sendFile(path.join(__dirname, 'privacy.html')));
app.get('/terms', (req, res) => res.sendFile(path.join(__dirname, 'terms.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'admin.html')));

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

app.listen(PORT, () => {
  console.log(`Skin Triage Technology & Engagement Platform running at http://localhost:${PORT}`);
});
