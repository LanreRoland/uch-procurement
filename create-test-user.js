#!/usr/bin/env node

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in the environment.');
}

async function signUpUser(email, password) {
  try {
    console.log(`\n📝 Creating test user: ${email}`);
    
    const response = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_KEY,
      },
      body: JSON.stringify({
        email,
        password,
      }),
    });

    const data = await response.json();
    
    if (response.ok) {
      console.log('✅ User created successfully!');
      console.log(`   Email: ${email}`);
      console.log(`   Password: ${password}`);
      return true;
    } else {
      console.log('Response:', JSON.stringify(data, null, 2));
      if (data.msg && (data.msg.includes('already exists') || data.msg.includes('duplicate'))) {
        console.log('ℹ️  User already exists (this is okay)');
        return true;
      }
      console.error('❌ Error creating user:', data.msg || data.error);
      return false;
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    return false;
  }
}

async function main() {
  console.log('🚀 UCH Procurement - Create Test User');
  console.log('='.repeat(50));
  
  const email = process.env.TEST_USER_EMAIL;
  const password = process.env.TEST_USER_PASSWORD;
  if (!email || !password) {
    throw new Error('Set TEST_USER_EMAIL and TEST_USER_PASSWORD; never commit test credentials.');
  }
  await signUpUser(email, password);
  
  console.log('\n' + '='.repeat(50));
  console.log('✅ Done!');
  console.log('\nYou can now test the app by:');
  console.log('1. Go to http://localhost:3001/admin/login');
  console.log(`2. Enter email: ${email}`);
  console.log('3. Enter the password supplied through TEST_USER_PASSWORD');
  console.log('4. Create a procurement notice!');
}

main().catch(console.error);
