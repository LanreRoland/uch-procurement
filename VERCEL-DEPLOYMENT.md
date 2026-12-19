# 🚀 Vercel Deployment Guide

Your code is ready to deploy! Follow these steps:

## Step 1: Create GitHub Repository

1. Go to https://github.com/new
2. **Repository name**: `uch-procurement`
3. **Description**: "UCH Procurement Portal - Federal Ministry Tender Management"
4. Select **Public** (for Vercel)
5. Click **Create repository**

## Step 2: Push Code to GitHub

After creating the repo, you'll see commands to run. Run these in your terminal:

```powershell
cd "C:\Users\USER\Lanre\uch Procurement"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/uch-procurement.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your actual GitHub username.

## Step 3: Deploy to Vercel

1. Go to https://vercel.com/new
2. Click **Import Git Repository**
3. Paste: `https://github.com/YOUR-USERNAME/uch-procurement.git`
4. Click **Continue**
5. **Project name**: `uch-procurement`
6. Click **Deploy**

### Add Environment Variables (Important!)

After clicking Deploy, Vercel will ask for environment variables:

Add these:
- **Name**: `NEXT_PUBLIC_SUPABASE_URL`
- **Value**: `https://lmzdxzcmjycbldnsdapl.supabase.co`

- **Name**: `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **Value**: Copy the current anon key from Supabase project settings; do not commit it to this repository.

Then click **Deploy**!

---

## 🎉 Your App Will Be Live!

You'll get a Vercel URL like: `https://uch-procurement.vercel.app`

### After Deployment:

1. Visit your live URL
2. Go to admin login: `https://your-url.vercel.app/admin/login`
3. Use credentials:
   - Email: `test.officer@gmail.com`
   - Password: Use the secure password supplied out-of-band.

### Before Testing Admin:
⚠️ **Don't forget**: Disable email confirmation in Supabase (see TESTING-GUIDE.md)

---

## ✅ Deployment Checklist

- [ ] GitHub repo created
- [ ] Code pushed to GitHub
- [ ] Vercel project imported
- [ ] Environment variables added
- [ ] Deployment successful
- [ ] Live URL working
- [ ] Admin login tested
- [ ] First notice created and published

---

**Questions?** Check TESTING-GUIDE.md for more info.
# Separate contractor and admin deployments

This codebase is deployed as two Vercel projects that share the same database and backend configuration:

- `uch-procurement`: contractor and public procurement portal (`PORTAL_MODE=contractor`)
- `admin-uchprocurement`: staff administration portal (`PORTAL_MODE=admin`)

Set `ADMIN_PORTAL_URL` and `NEXT_PUBLIC_ADMIN_PORTAL_URL` to the production admin URL on the contractor project. The contractor deployment redirects every `/admin` request to that URL. The admin deployment redirects every non-admin page to `/admin`, retaining the existing admin routes and functions without publishing the contractor interface on the admin hostname.
