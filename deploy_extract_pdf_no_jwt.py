#!/usr/bin/env python3
import json
import subprocess
import sys

# Read the three files
with open('supabase/functions/extract-whatnot-pdf/index.ts', 'r') as f:
    index_ts = f.read()

with open('supabase/functions/extract-whatnot-pdf/categoryMapper.ts', 'r') as f:
    category_ts = f.read()

with open('supabase/functions/extract-whatnot-pdf/pdfExtractor.ts', 'r') as f:
    extractor_ts = f.read()

# Prepare the MCP tool call
tool_call = {
    "name": "extract-whatnot-pdf",
    "slug": "extract-whatnot-pdf",
    "verify_jwt": False,
    "files": [
        {"name": "index.ts", "content": index_ts},
        {"name": "categoryMapper.ts", "content": category_ts},
        {"name": "pdfExtractor.ts", "content": extractor_ts}
    ]
}

print("Deploying extract-whatnot-pdf with JWT verification DISABLED...")
print(f"- index.ts: {len(index_ts)} characters")
print(f"- categoryMapper.ts: {len(category_ts)} characters")
print(f"- pdfExtractor.ts: {len(extractor_ts)} characters")
print("\nThis allows internal function-to-function calls without JWT tokens.")

# Save for manual deployment if needed
with open('/tmp/extract_pdf_deploy_payload.json', 'w') as f:
    json.dump(tool_call, f, indent=2)

print("\n✓ Deployment payload saved to /tmp/extract_pdf_deploy_payload.json")
print("✓ Use MCP deploy tool: mcp__supabase__deploy_edge_function")
