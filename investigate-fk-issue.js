import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Simple env parser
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

async function investigate() {
  console.log('=== Investigating Foreign Key Constraint Violation ===\n');

  // 1. Get recent subscription.updated events
  console.log('1. Recent customer.subscription.updated events:');
  const { data: events, error: eventsError } = await supabase
    .from('subscription_events')
    .select('*')
    .eq('event_type', 'customer.subscription.updated')
    .order('created_at', { ascending: false })
    .limit(5);

  if (eventsError) {
    console.error('Error fetching events:', eventsError);
  } else {
    events.forEach((event, idx) => {
      const metadata = event.event_data?.object?.metadata || {};
      console.log(`\n  Event ${idx + 1}:`);
      console.log(`    Stripe Event ID: ${event.stripe_event_id}`);
      console.log(`    Subscription ID: ${event.event_data?.object?.id}`);
      console.log(`    Customer ID: ${event.event_data?.object?.customer}`);
      console.log(`    Metadata org_id: ${metadata.org_id || 'MISSING'}`);
      console.log(`    Metadata plan_id: ${metadata.plan_id || 'MISSING'}`);
      console.log(`    Status: ${event.event_data?.object?.status}`);
      console.log(`    Created at: ${event.created_at}`);
      console.log(`    Processed: ${event.processed}`);
    });
  }

  // 2. Get all organizations
  console.log('\n\n2. All organizations in database:');
  const { data: orgs, error: orgsError } = await supabase
    .from('organizations')
    .select('id, name, owner_id, created_at')
    .order('created_at', { ascending: false });

  if (orgsError) {
    console.error('Error fetching organizations:', orgsError);
  } else {
    console.log(`  Total organizations: ${orgs.length}\n`);
    orgs.forEach((org, idx) => {
      console.log(`  ${idx + 1}. ${org.name}`);
      console.log(`     ID: ${org.id}`);
      console.log(`     Owner: ${org.owner_id}`);
      console.log(`     Created: ${org.created_at}\n`);
    });
  }

  // 3. Check validation_failed events
  console.log('\n3. Subscription validation failures:');
  const { data: failures, error: failuresError } = await supabase
    .from('subscription_events')
    .select('*')
    .eq('event_type', 'subscription.validation_failed')
    .order('created_at', { ascending: false })
    .limit(10);

  if (failuresError) {
    console.error('Error fetching validation failures:', failuresError);
  } else if (failures.length === 0) {
    console.log('  No validation failures found (this is expected if webhook hasn\'t been updated yet)');
  } else {
    failures.forEach((failure, idx) => {
      console.log(`\n  Failure ${idx + 1}:`);
      console.log(`    Reason: ${failure.event_data?.reason}`);
      console.log(`    Org ID: ${failure.event_data?.org_id}`);
      console.log(`    Subscription ID: ${failure.event_data?.subscription_id}`);
      console.log(`    Message: ${failure.event_data?.message}`);
      console.log(`    Created at: ${failure.created_at}`);
    });
  }

  // 4. Cross-check: Find org_ids in events that don't exist
  console.log('\n\n4. Analyzing org_id mismatches:');
  if (events && orgs) {
    const orgIds = new Set(orgs.map(o => o.id));
    events.forEach((event, idx) => {
      const metadata = event.event_data?.object?.metadata || {};
      const orgIdFromStripe = metadata.org_id;

      if (orgIdFromStripe) {
        const exists = orgIds.has(orgIdFromStripe);
        console.log(`\n  Event ${idx + 1}: ${event.event_data?.object?.id}`);
        console.log(`    Org ID from Stripe: ${orgIdFromStripe}`);
        console.log(`    Exists in DB: ${exists ? '✓ YES' : '✗ NO - THIS IS THE PROBLEM!'}`);

        if (!exists) {
          console.log(`    ** Foreign key constraint will fail for this org_id **`);
        }
      } else {
        console.log(`\n  Event ${idx + 1}: Missing org_id in metadata`);
      }
    });
  }

  // 5. Check existing subscriptions
  console.log('\n\n5. Existing organization_subscriptions:');
  const { data: subs, error: subsError } = await supabase
    .from('organization_subscriptions')
    .select('id, org_id, plan_id, status, stripe_subscription_id, stripe_customer_id')
    .order('created_at', { ascending: false })
    .limit(10);

  if (subsError) {
    console.error('Error fetching subscriptions:', subsError);
  } else {
    console.log(`  Total subscriptions: ${subs.length}\n`);
    subs.forEach((sub, idx) => {
      console.log(`  ${idx + 1}. Subscription ${sub.id}`);
      console.log(`     Org ID: ${sub.org_id}`);
      console.log(`     Plan ID: ${sub.plan_id}`);
      console.log(`     Status: ${sub.status}`);
      console.log(`     Stripe Sub ID: ${sub.stripe_subscription_id}`);
      console.log(`     Stripe Customer: ${sub.stripe_customer_id}\n`);
    });
  }

  console.log('\n=== Investigation Complete ===');
}

investigate().catch(console.error);
