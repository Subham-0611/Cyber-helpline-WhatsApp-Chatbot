require('dotenv').config();
const express = require('express');
const twilio = require('twilio');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, { cors: { origin: '*' } });

app.use(cors());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());
app.use('/uploads', express.static('uploads'));

// Rate limiting (100 req/15min per IP)
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use('/webhook', limiter);

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('MongoDB connected'))
    .catch(err => console.error('MongoDB connection error:', err));

// Schemas
const complaintSchema = new mongoose.Schema({
    ticket: { type: String, unique: true },
    personal: {
        name: String,
        father: String,
        dob: String,
        phone: String,
        email: String,
        gender: String,
        village: String,
        po: String,
        ps: String,
        district: String,
        pin: String
    },
    fraud_type: String,
    documents: [String],  // URLs for media/uploads
    status: { type: String, default: 'Pending' },
    timestamp: { type: Date, default: Date.now }
});
const Complaint = mongoose.model('Complaint', complaintSchema);

const adminSchema = new mongoose.Schema({ email: String, password: String });
const Admin = mongoose.model('Admin', adminSchema);

// Create default admin (run once)
(async () => {
    const hashed = await bcrypt.hash(process.env.ADMIN_PASS, 10);
    await Admin.findOneAndUpdate(
        { email: process.env.ADMIN_EMAIL },
        { email: process.env.ADMIN_EMAIL, password: hashed },
        { upsert: true }
    );
    console.log('Default admin created/updated');
})();

// Ticket Generator
const genTicket = () => `OD1930-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${uuidv4().slice(0, 4).toUpperCase()}`;

// Validation Function
const validateField = (field, val) => {
    const validators = {
        phone: /^\d{10}$/,
        email: /^[\w\.-]+@[\w\.-]+\.\w+$/,
        pin: /^\d{6}$/,
        dob: /^\d{2}\/\d{2}\/\d{4}$/
    };
    return validators[field] ? validators[field].test(val) : true;
};

// Multer for Media Uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// Twilio Client
const client = twilio(process.env.TWILIO_SID, process.env.TWILIO_TOKEN);

// User States (In-memory; use Redis for prod)
const users = {};

// Webhook Route (Core Chatbot Logic)
app.post('/webhook', upload.single('Media0'), async (req, res) => {
    const fromNum = req.body.From;
    let body = req.body.Body ? req.body.Body.trim().toLowerCase() : '';
    const mediaUrl = req.file ? `/uploads/${req.file.filename}` : null;  // Relative for static serve

    const twiml = new twilio.twiml.MessagingResponse();
    const msg = twiml.message();

    if (!users[fromNum]) {
        users[fromNum] = { state: 'welcome', data: { personal: {}, documents: [] } };
    }
    const { state, data } = users[fromNum];

    // Handle Media Upload (add to docs during collection)
    if (mediaUrl && state.startsWith('collect_')) {
        data.documents.push(`http://localhost:5000${mediaUrl}`);  // Prod: Use S3 URL
        msg.body('Document received. Continue with next field.');
    }

    // Welcome Menu
    if (state === 'welcome') {
        msg.body('Welcome to 1930 Cyber Helpline, Odisha!\nA: New Complaint\nB: Status Check\nC: Account Unfreeze\nD: Other Queries\nReply A/B/C/D.');
        users[fromNum].state = 'menu';
    }
    // Menu Branching
    else if (state === 'menu') {
        if (body === 'a') {
            msg.body('A: New Complaint. Related to Financial Fraud? Reply Yes/No.');
            users[fromNum].state = 'financial_check';
        } else if (body === 'b') {
            msg.body('B: Status Check. Provide Acknowledgement Number or Mobile Number.');
            users[fromNum].state = 'status_input';
        } else if (body === 'c') {
            msg.body('C: Account Unfreeze. Provide Account Number.');
            users[fromNum].state = 'unfreeze_input';
        } else if (body === 'd') {
            msg.body('D: Other Queries. Describe your query (e.g., "I have been scammed" or "My money is stuck").');
            users[fromNum].state = 'other_query';
        } else {
            msg.body('Invalid option. Reply A/B/C/D.');
        }
    }
    // A: New Complaint Branches
    else if (state === 'financial_check') {
        if (body.includes('yes')) {
            msg.body('A1: Types of Financial Fraud (reply number 1-22 or "other"):\n1: Investment/Trading/IPO Fraud\n2: Customer Care Fraud\n3: UPI Fraud (UPI/IMPS/INB/NEFT/RTGS)\n4: APK Fraud\n5: Fake Franchisee/Dealership Fraud\n6: Online Job Fraud\n7: Debit Card Fraud\n8: Credit Card Fraud\n9: E-Commerce Fraud\n10: Loan App Fraud\n11: Sextortion Fraud\n12: OLX Fraud\n13: Lottery Fraud\n14: Hotel Booking Fraud\n15: Gaming App Fraud\n16: AEPS Fraud\n17: Tower Installation Fraud\n18: E-Wallet Fraud\n19: Digital Arrest Fraud\n20: Fake Website Scam Fraud\n21: Ticket Booking Fraud\n22: Insurance Maturity Fraud\nOthers');
            users[fromNum].fraud_cat = 'financial';
            users[fromNum].state = 'financial_type';
        } else {
            msg.body('A2: Related to Social Media Fraud? Reply Yes/No.');
            users[fromNum].state = 'social_check';
        }
    } else if (state === 'social_check') {
        if (body.includes('yes')) {
            msg.body('A2.1: Type of Fraud (reply letter):\na: Facebook (Impersonation/Fake/Hack/Obscene)\nb: Instagram\nc: X\nd: WhatsApp\ne: Telegram\nf: Gmail\ng: Fraud Call');
            users[fromNum].fraud_cat = 'social';
            users[fromNum].state = 'social_type';
        } else {
            msg.body('Complaint type not matched. Reply A for new complaint.');
            users[fromNum].state = 'menu';
        }
    }
    // Financial Type + Docs Prompt
    else if (state === 'financial_type') {
        const fraudMap = {
            '1': 'Investment/Trading/IPO Fraud', '2': 'Customer Care Fraud', '3': 'UPI Fraud',
            '4': 'APK Fraud', '5': 'Fake Franchisee/Dealership Fraud', '6': 'Online Job Fraud',
            '7': 'Debit Card Fraud', '8': 'Credit Card Fraud', '9': 'E-Commerce Fraud',
            '10': 'Loan App Fraud', '11': 'Sextortion Fraud', '12': 'OLX Fraud',
            '13': 'Lottery Fraud', '14': 'Hotel Booking Fraud', '15': 'Gaming App Fraud',
            '16': 'AEPS Fraud', '17': 'Tower Installation Fraud', '18': 'E-Wallet Fraud',
            '19': 'Digital Arrest Fraud', '20': 'Fake Website Scam Fraud',
            '21': 'Ticket Booking Fraud', '22': 'Insurance Maturity Fraud'
        };
        data.fraud_type = fraudMap[body] || 'Other Financial Fraud';
        msg.body(`Selected: ${data.fraud_type}\nA1.1: Submit docs (upload one by one):\na: Aadhaar/PAN photo\nb: Bank account front page\nc: Bank statement (highlight fraud txns w/ ref#)\nd: Debit msg screenshot w/ ref#/date/time (if no statement)\ne: UPI screenshot w/ UTR/date/time\nf: Credit card statement/spent msg ref# (if CC fraud)\ng: Beneficiary details/amount/ref#/date/time\nNow, Name?`);
        users[fromNum].fields = ['name', 'father', 'dob', 'phone', 'email', 'gender', 'village', 'po', 'ps', 'district', 'pin'];
        users[fromNum].state = 'collect_0';
    }
    // Social Type + Specific Links/Docs
    else if (state === 'social_type') {
        const socialMap = {
            'a': 'Facebook Fraud', 'b': 'Instagram Fraud', 'c': 'X Fraud', 'd': 'WhatsApp Fraud',
            'e': 'Telegram Fraud', 'f': 'Gmail Fraud', 'g': 'Fraud Call'
        };
        data.fraud_type = socialMap[body] || 'Other Social Fraud';
        let prompt = `Selected: ${data.fraud_type}\n`;
        if (body === 'a' || body === 'b') {
            prompt += 'First, register at Meta India: https://help.meta.com/requests/1371776380779082/\nThen upload:\na: Request Letter\nb: Aadhaar/Any Govt ID\nc: Disputed Screenshots\nd: Alleged URL\ne: Original ID screenshot w/ URL (if impersonation)\nNow, Name?';
        } else if (body === 'c') {
            prompt += 'Register at X India: https://help.x.com/en/forms/account-access\nUpload:\na: Request Letter\nb: Aadhaar/Any Govt ID\nc: Disputed Screenshots\nd: Alleged URL\nNow, Name?';
        } else if (body === 'd') {
            prompt += 'Dial ##002# from hacked number to remove call forwarding.\nRegister at WhatsApp India: https://www.whatsapp.com/contact/forms/1534459096974129\nUpload:\nf: Request Letter\ng: Aadhaar/Any Govt ID\nh: Disputed Screenshots w/ hacked number\nNow, Name?';
        } else if (body === 'e') {
            prompt += 'Register at Telegram India: https://telegram.org/support\nUpload:\nb: Request Letter\nc: Aadhaar/Any Govt ID\nd: Disputed Screenshots w/ hacked number/ID\nNow, Name?';
        } else if (body === 'f') {
            prompt += 'Register at Google: https://accounts.google.com/v3/signin/recoveryidentifier?flowName=GlifWebSignIn&dsh=S-1358042667:1761737339859572\nNow, Name?';
        } else if (body === 'g') {
            prompt += 'Report at Sancharsaathi: https://www.sancharsaathi.gov.in/sfc/Home/sfc-complaint.jsp\nOur agent will call/message shortly.\nNow, Name?';
        }
        msg.body(prompt);
        users[fromNum].fields = ['name', 'father', 'dob', 'phone', 'email', 'gender', 'village', 'po', 'ps', 'district', 'pin'];
        users[fromNum].state = 'collect_0';
    }
    // Data Collection & Validation
    else if (state.startsWith('collect_')) {
        const idx = parseInt(state.split('_')[1]);
        const fields = ['name', 'father', 'dob', 'phone', 'email', 'gender', 'village', 'po', 'ps', 'district', 'pin'];
        const field = fields[idx];
        let val = req.body.Body ? req.body.Body.trim() : '';

        if (!validateField(field, val)) {
            msg.body(`Invalid ${field.replace('_', ' ')}. Please retry (e.g., phone: 10 digits, email: user@ex.com, PIN: 6 digits, DOB: DD/MM/YYYY).`);
            return res.type('text/xml').send(twiml.toString());
        }

        data.personal[field] = val;

        if (idx < fields.length - 1) {
            const nextField = fields[idx + 1].replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
            msg.body(`${nextField}?`);
            users[fromNum].state = `collect_${idx + 1}`;
        } else {
            // Submit & Store
            const ticket = genTicket();
            const newComplaint = new Complaint({ ...data, ticket });
            await newComplaint.save();
            io.emit('new-complaint', newComplaint);  // Real-time update
            msg.body(`Success! Reference Number: ${ticket}\nYour complaint is registered. Agent will call/message shortly for follow-up.\nTrack via B.`);
            users[fromNum] = { state: 'welcome', data: { personal: {}, documents: [] } };  // Reset
        }
        users[fromNum].data = data;
        return res.type('text/xml').send(twiml.toString());
    }
    // B: Status Check
    else if (state === 'status_input') {
        const query = req.body.Body ? req.body.Body.trim() : '';
        const result = await Complaint.findOne({ $or: [{ ticket: query }, { 'personal.phone': query }] });
        if (result) {
            msg.body(`Status for ${query}: Ticket ${result.ticket} - ${result.personal.name} - ${result.fraud_type} - ${result.status}\nAgent will follow up.`);
        } else {
            msg.body('No record found. Submit new details: Name?');
            users[fromNum].fields = ['name', 'father', 'dob', 'phone', 'email', 'gender', 'village', 'po', 'ps', 'district', 'pin'];
            users[fromNum].state = 'collect_0';
            users[fromNum].fraud_cat = 'status';  // Flag for non-new
        }
        return res.type('text/xml').send(twiml.toString());
    }
    // C: Account Unfreeze
    else if (state === 'unfreeze_input') {
        data.account = req.body.Body ? req.body.Body.trim() : '';
        msg.body(`Account ${data.account} noted. Submit details: Name?`);
        users[fromNum].fields = ['name', 'father', 'dob', 'phone', 'email', 'gender', 'village', 'po', 'ps', 'district', 'pin'];
        users[fromNum].state = 'collect_0';
        users[fromNum].fraud_cat = 'unfreeze';
        return res.type('text/xml').send(twiml.toString());
    }
    // D: Other Queries (Basic NLU)
    else if (state === 'other_query') {
        const query = req.body.Body ? req.body.Body.toLowerCase() : '';
        if (query.includes('scam') || query.includes('money stuck') || query.includes('fraud')) {
            msg.body('Detected common query. Redirect to A: New Complaint.');
            users[fromNum].state = 'menu';
        } else {
            msg.body('Query logged. Our agent will call/message shortly to assist.');
            // Log query to DB if needed
        }
        users[fromNum].state = 'welcome';
    }

    res.type('text/xml').send(twiml.toString());
});

// Admin APIs
app.post('/api/login', async (req, res) => { 
    const { email, password } = req.body;
    const admin = await Admin.findOne({ email });
    if (admin && await bcrypt.compare(password, admin.password)) {
        const token = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '1h' });
        res.json({ token });
    } else {
        res.status(401).json({ error: 'Invalid credentials' });
    }
});

const authMiddleware = (req, res, next) => {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token || !jwt.verify(token, process.env.JWT_SECRET)) {
        return res.status(401).json({ error: 'Access denied. No token or invalid.' });
    }
    next();
};

app.get('/api/complaints', authMiddleware, async (req, res) => {
    const complaints = await Complaint.find().sort({ timestamp: -1 }).limit(100);
    res.json(complaints);
});

app.get('/api/export/csv', authMiddleware, async (req, res) => {
    const complaints = await Complaint.find();
    const csvWriter = createCsvWriter({
        path: 'temp-complaints.csv',
        header: [
            { id: 'ticket', title: 'Ticket' },
            { id: 'personal.name', title: 'Name' },
            { id: 'personal.phone', title: 'Phone' },
            { id: 'fraud_type', title: 'Fraud Type' },
            { id: 'status', title: 'Status' },
            { id: 'timestamp', title: 'Timestamp' }
            // Add more fields as needed
        ]
    });
    await csvWriter.writeRecords(complaints);
    res.download('temp-complaints.csv', 'complaints.csv', () => {
        // Cleanup temp file in prod
    });
});

// Add this new endpoint after your existing /api/complaints endpoint
app.patch('/api/complaints/:id/status', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const complaint = await Complaint.findByIdAndUpdate(
            id,
            { status },
            { new: true }
        );

        if (!complaint) {
            return res.status(404).json({ error: 'Complaint not found' });
        }

        // Emit real-time update to all connected clients
        io.emit('complaint-updated', complaint);

        res.json(complaint);
    } catch (err) {
        res.status(500).json({ error: 'Failed to update status' });
    }
});

app.get('/api/export/json', authMiddleware, async (req, res) => {
    const complaints = await Complaint.find();
    res.setHeader('Content-Disposition', 'attachment; filename=complaints.json');
    res.json(complaints);
});

// Socket.io for Real-Time
io.on('connection', (socket) => {
    console.log('Admin dashboard connected');
    socket.on('disconnect', () => console.log('Admin disconnected'));
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});