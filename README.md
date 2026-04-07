# Whatnot Scanning System

A comprehensive warehouse management and scanning solution designed for Whatnot sellers, featuring barcode scanning, inventory tracking, auto-responder messaging, and real-time analytics.

## Features

### Core Functionality
- **Barcode Scanning**: Camera and manual barcode input with audio/visual feedback
- **Order Management**: CSV/PDF order upload with automatic processing
- **Tray System**: Organize items by tray locations with visual heat maps
- **Box Packing**: Streamlined packing workflow with verification
- **Mobile Support**: Dedicated mobile interface for on-the-go warehouse operations

### Advanced Features
- **Whatnot Integration**:
  - Auto-responder for customer messages
  - Product listing generator with AI descriptions
  - Postage label extraction from PDFs
  - Message categorization and tracking

- **Communication**:
  - Real-time team chat system
  - Broadcast announcements with priority levels
  - Mobile-synchronized messaging

- **Analytics & Reporting**:
  - Real-time dashboard with key metrics
  - Item condition tracking
  - Location-based analytics
  - Performance insights

## Tech Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Styling**: Tailwind CSS
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth
- **Real-time**: Supabase Realtime subscriptions
- **Barcode Scanning**: html5-qrcode
- **Barcode Generation**: jsbarcode
- **AI**: OpenAI GPT for product descriptions

## Prerequisites

- Node.js 18+ and npm
- Supabase account and project
- OpenAI API key (for AI features)
- Twilio account (optional, for SMS notifications)

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd whatnot-scanning-system
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Configuration**

   Copy the example environment file:
   ```bash
   cp .env.example .env
   ```

   Update `.env` with your actual credentials:
   - `VITE_SUPABASE_URL`: Your Supabase project URL
   - `VITE_SUPABASE_ANON_KEY`: Your Supabase anon/public key
   - `OPENAI_API_KEY`: Your OpenAI API key
   - Other optional configuration values

4. **Database Setup**

   The database migrations are located in `supabase/migrations/`. Apply them in order:
   ```bash
   # If using Supabase CLI
   supabase db push

   # Or apply manually through Supabase Dashboard > SQL Editor
   ```

5. **Start Development Server**
   ```bash
   npm run dev
   ```

   Access the application at `http://localhost:5173`

## Project Structure

```
├── src/
│   ├── components/        # React components
│   │   ├── *Dashboard.tsx # Main and mobile dashboards
│   │   ├── Scan*.tsx     # Scanning components
│   │   ├── Whatnot*.tsx  # Whatnot integration components
│   │   ├── Mobile*.tsx   # Mobile-specific components
│   │   └── ...
│   ├── lib/              # Core libraries
│   │   ├── supabase.ts   # Supabase client & types
│   │   ├── barcodes.ts   # Barcode utilities
│   │   └── shipping.ts   # Shipping calculations
│   ├── utils/            # Utility functions
│   │   ├── voiceService.ts
│   │   ├── audioFeedbackService.ts
│   │   └── ...
│   ├── config/           # Configuration files
│   └── types/            # TypeScript type definitions
├── supabase/
│   ├── migrations/       # Database migrations
│   └── functions/        # Supabase Edge Functions
├── public/               # Static assets
└── dist/                 # Production build output
```

## Database Schema

### Core Tables
- `orders`: Customer orders with tracking and status
- `items`: Individual items belonging to orders
- `boxes`: Box management for packing
- `scan_logs`: History of all scanning activity
- `item_history`: Detailed item state changes

### Whatnot Tables
- `whatnot_messages`: Customer messages from Whatnot
- `whatnot_settings`: Configuration for auto-responder
- `product_listings`: AI-generated product descriptions
- `pdf_uploads`: Tracking for uploaded postage PDFs

### Communication Tables
- `chat_rooms`: Team chat rooms
- `chat_messages`: Chat messages
- `chat_participants`: Room membership
- `broadcast_announcements`: Warehouse-wide announcements

## Usage

### Workflow Overview

1. **Upload Orders**: Import CSV or PDF files with order data
2. **Scan to Tray**: Scan items and assign them to tray locations
3. **Pack Orders**: Scan items into boxes for shipping
4. **Track Progress**: Monitor real-time analytics and status

### Mobile Access

Mobile-optimized views are available at:
- `/mobile` - Mobile dashboard
- `/mobile-box` - Mobile packing interface
- `/mobile-items` - Mobile item management
- `/mobile-boxes` - Mobile box management

### Whatnot Features

#### Auto-Responder
Configure in Settings (accessible from Whatnot panel):
- Operating hours
- Whatnot credentials
- OpenAI API key
- Notification preferences

#### Product Lister
1. Navigate to Product Lister from dashboard
2. Scan or enter barcode
3. AI generates title, description, and bullet points
4. Copy generated content to Whatnot listing

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint
- `npm run typecheck` - Run TypeScript type checking

### Code Quality

- TypeScript strict mode enabled
- ESLint configured with React hooks plugin
- Prettier for code formatting (recommended)

### Testing

Tests can be added using Vitest (not currently configured):
```bash
npm install -D vitest @testing-library/react @testing-library/jest-dom
```

## Deployment

### Build for Production

```bash
npm run build
```

The build output will be in the `dist/` directory.

### Deployment Platforms

**Vercel** (Recommended):
```bash
npm install -g vercel
vercel
```

**Netlify**:
- Connect your repository
- Build command: `npm run build`
- Publish directory: `dist`

**Other Platforms**:
- Ensure Node.js 18+ is available
- Run `npm run build`
- Serve the `dist/` directory

### Environment Variables

Remember to set environment variables in your deployment platform:
- All `VITE_*` variables must be set at build time
- Server-side variables (for Edge Functions) are configured in Supabase

## Security Considerations

1. **Never commit `.env` file** - It's in `.gitignore` for a reason
2. **Rotate API keys regularly** - Especially OpenAI and Supabase keys
3. **Use Row Level Security (RLS)** - Already configured in migrations
4. **HTTPS only** - Ensure your deployment uses HTTPS
5. **Supabase policies** - Review and adjust RLS policies for your use case

## Troubleshooting

### Camera Not Working
- Ensure HTTPS is enabled (required for camera access)
- Check browser permissions
- Try different browsers (Chrome/Edge work best)

### Barcode Scanning Issues
- Ensure good lighting
- Hold barcode steady in frame
- Check barcode format compatibility

### Database Connection Issues
- Verify Supabase URL and key in `.env`
- Check Supabase project status
- Ensure RLS policies allow access

### Mobile Issues
- See `MOBILE_GUIDE.md` and `MOBILE_TROUBLESHOOTING.md` for detailed mobile-specific help

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run linting and type checking
5. Submit a pull request

## License

[Your License Here]

## Support

For issues and questions:
- Create an issue in the repository
- Check existing documentation in the `/docs` folder
- Review Supabase documentation for database questions

## Acknowledgments

- Built with React and Vite
- Powered by Supabase
- AI features by OpenAI
- Icons by Lucide React
