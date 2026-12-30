const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// مصفوفة تخزين الرسائل الواردة والصادرة
let messageStore = [];

// 1. مسار استقبال الـ Webhook الفوري عند وصول SMS على رقمك
app.post('/api/webhook/sms', (req, res) => {
  const fromNumber = req.body.From || req.body.from || req.body.sender;
  const messageBody = req.body.Body || req.body.message || req.body.text;

  const inboundMsg = {
    id: Date.now().toString(),
    direction: 'inbound',
    phone: fromNumber || 'مجهول',
    body: messageBody || '',
    timestamp: new Date().toISOString()
  };

  messageStore.unshift(inboundMsg);
  console.log(`[رسالة جديدة استُلمت] من ${fromNumber}: ${messageBody}`);

  res.status(200).send('<Response></Response>');
});

// 2. مسار إرسال رسالة SMS
app.post('/api/send-sms', async (req, res) => {
  const { to, message } = req.body;
  if (!to || !message) {
    return res.status(400).json({ success: false, error: 'يرجى تزويد الرقم ونص الرسالة' });
  }

  try {
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
      const twilio = require('twilio');
      const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
      const result = await client.messages.create({
        body: message,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: to
      });
      messageStore.unshift({
        id: result.sid,
        direction: 'outbound',
        phone: to,
        body: message,
        timestamp: new Date().toISOString()
      });
      return res.json({ success: true, messageId: result.sid });
    }

    messageStore.unshift({
      id: Date.now().toString(),
      direction: 'outbound',
      phone: to,
      body: message,
      timestamp: new Date().toISOString()
    });
    res.json({ success: true, note: 'تم تسجيل الرسالة في النظام' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 3. مسار جلب الرسائل للواجهة (Polling API)
app.get('/api/messages', (req, res) => {
  res.json({ success: true, messages: messageStore });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`الخادم يعمل على البورت ${PORT}`));
