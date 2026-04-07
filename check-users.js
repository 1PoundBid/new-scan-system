import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const envContent = readFileSync(resolve(__dirname, '.env'), 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const match = line.match(/^([^=]+)=(.+)$/);
  if (match) {
    env[match[1].trim()] = match[2].trim();
  }
});

const supabase = createClient(
  env.VITE_SUPABASE_URL,
  env.VITE_SUPABASE_ANON_KEY
);

async function checkUsers() {
  console.log('=== Checking Users and Organizations ===\n');

  // Check user_profiles
  console.log('1. User Profiles:');
  const { data: profiles, error: profilesError } = await supabase
    .from('user_profiles')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(10);

  if (profilesError) {
    console.error('Error fetching profiles:', profilesError);
  } else {
    console.log(`  Total profiles: ${profiles.length}\n`);
    profiles.forEach((profile, idx) => {
      console.log(`  ${idx + 1}. ${profile.email || 'No email'}`);
      console.log(`     User ID: ${profile.user_id}`);
      console.log(`     Name: ${profile.name || 'N/A'}`);
      console.log(`     Created: ${profile.created_at}\n`);
    });
  }

  // Check organization_members
  console.log('\n2. Organization Members:');
  const { data: members, error: membersError } = await supabase
    .from('organization_members')
    .select('*')
    .order('invited_at', { ascending: false })
    .limit(10);

  if (membersError) {
    console.error('Error fetching members:', membersError);
  } else {
    console.log(`  Total members: ${members.length}\n`);
    members.forEach((member, idx) => {
      console.log(`  ${idx + 1}. User: ${member.user_id}`);
      console.log(`     Org ID: ${member.org_id}`);
      console.log(`     Role: ${member.role}`);
      console.log(`     Status: ${member.status}\n`);
    });
  }

  // Check subscription_events for more clues
  console.log('\n3. All Subscription Events (last 10):');
  const { data: allEvents, error: eventsError } = await supabase
    .from('subscription_events')
    .select('event_type, stripe_event_id, created_at, processed')
    .order('created_at', { ascending: false })
    .limit(10);

  if (eventsError) {
    console.error('Error fetching events:', eventsError);
  } else {
    console.log(`  Total events: ${allEvents.length}\n`);
    allEvents.forEach((event, idx) => {
      console.log(`  ${idx + 1}. ${event.event_type}`);
      console.log(`     Event ID: ${event.stripe_event_id}`);
      console.log(`     Created: ${event.created_at}`);
      console.log(`     Processed: ${event.processed}\n`);
    });
  }

  console.log('\n=== Check Complete ===');
}

checkUsers().catch(console.error);
