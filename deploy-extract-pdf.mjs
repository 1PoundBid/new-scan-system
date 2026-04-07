import { readFileSync } from 'fs';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase configuration');
  process.exit(1);
}

console.log('Reading function files...');

const indexContent = readFileSync('supabase/functions/extract-whatnot-pdf/index.ts', 'utf8');
const categoryContent = readFileSync('supabase/functions/extract-whatnot-pdf/categoryMapper.ts', 'utf8');
const extractorContent = readFileSync('supabase/functions/extract-whatnot-pdf/pdfExtractor.ts', 'utf8');

console.log(`Loaded files:
  - index.ts: ${indexContent.length} chars
  - categoryMapper.ts: ${categoryContent.length} chars
  - pdfExtractor.ts: ${extractorContent.length} chars
`);

console.log('Note: Use the Supabase Management API or CLI to redeploy with --no-verify-jwt flag');
console.log('Files are ready at: supabase/functions/extract-whatnot-pdf/');
console.log('\nTo deploy manually, ensure JWT verification is disabled for internal function calls.');
