import json
import sys

# Read the prepared payload
with open('/tmp/extract_pdf_deploy_payload.json', 'r') as f:
    payload = json.load(f)

# Print deployment params for MCP tool
print("DEPLOYMENT_PAYLOAD_START")
print(json.dumps(payload))
print("DEPLOYMENT_PAYLOAD_END")
