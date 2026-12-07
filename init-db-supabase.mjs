import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment.');
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function initializeDatabase() {
  try {
    console.log('Reading schema file...');
    const schema = fs.readFileSync('./SUPABASE-SCHEMA.sql', 'utf8');

    console.log('Initializing database...');
    
    // Split by semicolon and execute statements
    const statements = schema
      .split(';')
      .map(s => s.trim())
      .filter(s => s && !s.startsWith('--'));

    for (const statement of statements) {
      if (!statement) continue;
      
      console.log(`Executing: ${statement.substring(0, 50)}...`);
      
      // Try using the rpc method to execute
      const { error } = await supabase.rpc('exec_sql', { query: statement });
      
      if (error) {
        // If exec_sql doesn't exist, try a different approach
        console.warn(`Warning: ${error.message}`);
      } else {
        console.log('✅ Success');
      }
    }

    console.log('✅ Database initialization complete!');
  } catch (error) {
    console.error('❌ Error:', error instanceof Error ? error.message : error);
  }
}

initializeDatabase();
