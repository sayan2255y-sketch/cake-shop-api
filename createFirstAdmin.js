
const mongoose = require('mongoose');
require('dotenv').config();

const User = require('./models/userModel');
const readline = require('readline');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function ask(question) {
    return new Promise(resolve => rl.question(question, resolve));
}

async function createFirstAdmin() {
    try {
        await mongoose.connect(process.env.MONGODB_URL);
        console.log('\nMongoDB connected.\n');

        const existingAdmin = await User.findOne({ role: 'admin' });

        if (existingAdmin) {
            console.log('An admin account already exists. No new admin created.');
            return;
        }

        const first_name = await ask('Admin first name: ');
        const last_name = await ask('Admin last name: ');
        const email = (await ask('Admin email: ')).trim().toLowerCase();
        const password = await ask('Admin password: ');

        if (!first_name || !email || !password) {
            console.log('Name, email and password are required.');
            return;
        }

        if (password.length < 8) {
            console.log('Password must be at least 8 characters.');
            return;
        }

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            console.log('This email already belongs to a user. No changes made.');
            return;
        }

        const admin = new User({
            first_name,
            last_name,
            email,
            password,
            role: 'admin'
        });

        await admin.save();

        console.log('\nFirst admin created successfully!');
        console.log('Email:', admin.email);
        console.log('Role:', admin.role);

    } catch (error) {
        console.error('Setup failed:', error.message);
    } finally {
        rl.close();
        await mongoose.disconnect().catch(() => {});
    }
}

createFirstAdmin();
