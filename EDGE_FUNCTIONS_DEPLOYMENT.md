# 🚀 Edge Functions Deployment Guide

Your Supabase CLI is ready to use via `npx`!

---

## ✅ Supabase CLI is Available

You can run Supabase commands using:
```bash
npx supabase [command]
```

---

## 📋 Quick Deployment Options

### Option 1: Use the Automated Script (Easiest)

```bash
cd /tmp/cc-agent/60134434/project

# Run the deployment script
./migration-export/05-edge-functions-deploy.sh
```

The script will:
- Check if you're linked to a project
- Prompt for your new project reference ID
- Deploy all 35 Edge Functions automatically
- Show you a summary of successes/failures

---

### Option 2: Manual Step-by-Step

#### Step 1: Login to Supabase
```bash
npx supabase login
```

This will open your browser to authenticate.

#### Step 2: Link to Your New Project
```bash
npx supabase link --project-ref YOUR_NEW_PROJECT_REF
```

**Where to find your project reference:**
- Go to your Supabase dashboard
- Your project URL looks like: `https://xxxxx.supabase.co`
- The `xxxxx` part is your project reference

#### Step 3: Deploy All Functions
```bash
cd /tmp/cc-agent/60134434/project

# Deploy all functions at once
for dir in supabase/functions/*/; do
  func=$(basename "$dir")
  echo "Deploying $func..."
  npx supabase functions deploy "$func"
done
```

#### Or Deploy One Function at a Time
```bash
# Test with one function first
npx supabase functions deploy stripe-webhook

# If successful, deploy others
npx supabase functions deploy send-email
npx supabase functions deploy extract-whatnot-pdf
# etc...
```

---

## 📦 List of Edge Functions to Deploy

Your project has **35 Edge Functions:**

**Stripe Functions:**
- stripe-checkout
- stripe-webhook
- stripe-customer-portal
- stripe-cancel-subscription
- stripe-reactivate-subscription
- stripe-update-subscription
- test-stripe-config

**Email Functions:**
- send-email
- send-welcome-email
- send-broadcast-email
- send-team-invitation
- send-scheduled-reports
- send-trial-reminders
- process-email-queue

**Whatnot Functions:**
- extract-whatnot-pdf
- whatnot-categorize-message
- whatnot-check-messages
- whatnot-notify
- whatnot-send-reply

**Order/Job Management:**
- clear-all-orders
- backup-database
- jobs-ack
- jobs-next
- process-message
- manual-send
- outbound-send-reply

**System Functions:**
- process-subscription-renewals
- reset-monthly-usage
- retry-failed-payments
- enforce-data-retention
- system-health-check
- webhooks-inbound

**Report Functions:**
- generate-product-listing
- generate-report-export
- run-custom-report

---

## 🔍 Verify Deployment

After deploying, check your functions:

```bash
# List all deployed functions
npx supabase functions list

# Check a specific function's details
npx supabase functions inspect stripe-webhook
```

In Supabase Dashboard:
1. Go to **Edge Functions** section
2. You should see all 35 functions listed
3. Click on any function to see logs and test it

---

## ⚠️ Common Issues & Solutions

### Issue: "Not logged in"
**Solution:**
```bash
npx supabase login
```

### Issue: "Project not linked"
**Solution:**
```bash
npx supabase link --project-ref YOUR_PROJECT_REF
```

### Issue: "Function deployment failed"
**Possible causes:**
1. Check function code for syntax errors
2. Verify all imports are correct
3. Check Supabase logs for detailed error

**Debug:**
```bash
# Deploy with verbose output
npx supabase functions deploy FUNCTION_NAME --debug
```

### Issue: "Import map not found"
**Solution:** Most functions don't need import maps. Deploy without:
```bash
npx supabase functions deploy FUNCTION_NAME
```

---

## �� After Deployment

### 1. Update Stripe Webhooks
If you're using Stripe:
1. Go to Stripe Dashboard → Developers → Webhooks
2. Update webhook URL to:
   ```
   https://YOUR_NEW_PROJECT.supabase.co/functions/v1/stripe-webhook
   ```
3. Keep the same signing secret

### 2. Test Critical Functions

**Test Stripe:**
```bash
# In Stripe Dashboard, send test webhook
```

**Test Email:**
```bash
# Trigger a welcome email from your app
```

**Test PDF Upload:**
```bash
# Upload a test PDF in your app
```

### 3. Monitor Logs
```bash
# Watch logs for a specific function
npx supabase functions logs stripe-webhook --follow

# Or check in Supabase Dashboard → Edge Functions → Function Name → Logs
```

---

## 📝 Quick Reference

### Most Common Commands

```bash
# Login
npx supabase login

# Link project
npx supabase link --project-ref YOUR_REF

# Deploy one function
npx supabase functions deploy FUNCTION_NAME

# List deployed functions
npx supabase functions list

# View function logs
npx supabase functions logs FUNCTION_NAME

# Delete a function (if needed)
npx supabase functions delete FUNCTION_NAME
```

---

## 🆘 Need Help?

**Check function logs:**
```bash
npx supabase functions logs FUNCTION_NAME --limit 50
```

**Test a function directly:**
1. Go to Supabase Dashboard
2. Edge Functions → Your Function
3. Click "Invoke Function"
4. Send test payload

**Common documentation:**
- [Supabase Edge Functions Guide](https://supabase.com/docs/guides/functions)
- [Supabase CLI Reference](https://supabase.com/docs/reference/cli)

---

## ✅ Deployment Checklist

Before considering deployment complete:

- [ ] All 35 functions deployed successfully
- [ ] `npx supabase functions list` shows all functions
- [ ] Stripe webhook URL updated
- [ ] Test webhook received in Stripe
- [ ] Email function tested (send welcome email)
- [ ] PDF upload function tested
- [ ] No errors in function logs for 15 minutes
- [ ] Application connects to new database
- [ ] Critical user flows work end-to-end

---

**You're ready to deploy!** 🚀

Start with the automated script or follow the manual steps above.
