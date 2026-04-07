import { useNavigate } from 'react-router-dom';
import { Calendar, ArrowLeft, Clock } from 'lucide-react';

interface BlogPost {
  id: number;
  title: string;
  excerpt: string;
  content: string;
  date: string;
  readTime: string;
}

export default function Blog() {
  const navigate = useNavigate();

  const blogPosts: BlogPost[] = [
    {
      id: 1,
      title: "The Hidden Chaos After a Whatnot Auction: Why Processing Takes Longer Than Selling",
      excerpt: "Running a Whatnot auction is the fun part — the energy, the bids, the chat, the buzz. But everyone who sells on Whatnot knows… the real work starts after the live ends.",
      date: "November 2024",
      readTime: "3 min read",
      content: `Once the auction is over, you're suddenly faced with:

• 100+ sold items scattered across the table
• Buyers who bought multiple things across the whole stream
• Similar-looking products mixed together
• Orders needing to be packed, labelled, weighed and shipped
• Customers asking "Has my order shipped yet?" while you're still sorting pile #1

What should be a smooth 30–60 minutes of sorting can turn into a 4-hour marathon, especially if:

• Items don't have SKUs or stickers
• You lost track of who bought what
• You're manually matching orders to buyers
• You're handwriting labels or typing addresses manually

And it's draining.
For many sellers, the admin is what kills the fun.

This is exactly why Scan2Tray exists.
To take the stress out of the post-auction chaos and turn it into a simple, fast, repeatable system.

Because selling should be the hard part.
Not packing.`
    },
    {
      id: 2,
      title: "How Small Mistakes After a Whatnot Auction Can Cost Big Money",
      excerpt: "Everybody makes mistakes when packing orders — especially after a fast, busy live. But on Whatnot, mistakes don't just cause refunds… they damage your seller rating, your ranking, and your repeat buyers.",
      date: "November 2024",
      readTime: "4 min read",
      content: `Common mistakes we see every day:

Problem → Result
• Mixing up two buyers' orders → Refunds + disputes 😩
• Sending the wrong variation → Replacement cost + shipping again 📦
• Forgetting to include items from a multi-buy customer → Customer frustration + negative review
• Losing track of unshipped orders → Delayed shipments → account warnings

Most sellers don't make these mistakes because they're careless…
They make them because the process is messy.

When your auction ends, you're usually:

• Tired
• Surrounded by piles
• Trying to "remember who bought what"

That system works… until your stream gets bigger.

Scan2Tray solves this by removing memory from the workflow.
Every item gets scanned → every item goes to the right tray → every order is tracked automatically.

No thinking.
No guessing.
No mistakes.

Just fast, clean order fulfillment.`
    },
    {
      id: 3,
      title: "Why Whatnot Sellers Burn Out — And How to Prevent It",
      excerpt: "Let's be real: The reason most sellers burn out is not because of the auction. It's because of the after. The sorting, the packing, the messages, the mistakes, the late nights.",
      date: "November 2024",
      readTime: "4 min read",
      content: `When your business grows, your post-auction workflow has to grow too.

If it doesn't — you end up:

• Staying up until 2AM printing labels
• Dreading going live because of the packing that comes after
• Losing customers because orders aren't processed fast enough
• Struggling to scale beyond your living room

But here's the truth:

You don't need more time or more people.

You just need a system.

A system that:

✔ Tracks every item
✔ Assigns buyers automatically
✔ Tells you where everything goes
✔ Speeds up packing
✔ Reduces mistakes to zero

That's what Scan2Tray is built for.

Because your energy should go into running great auctions, not fighting piles of parcels on the floor.`
    },
    {
      id: 4,
      title: "How to Process 200 Whatnot Orders in Under an Hour (Without Hiring Staff)",
      excerpt: "Most people think scaling on Whatnot means hiring someone. Not true. The real bottleneck isn't people — it's time lost between actions.",
      date: "November 2024",
      readTime: "3 min read",
      content: `• Looking at the order list
• Picking the item
• Checking who bought it
• Sorting it into the right area
• Then repeating for every single piece

The trick is to remove all thinking from the workflow.

When an item is scanned and instantly assigned to the buyer's tray:

• No searching
• No double-checking
• No "Wait, who was that again?"

This means 1 person can do the work of 3.

Processing doesn't need more hands.
It needs less confusion.

That's where Scan2Tray steps in — it gives you warehouse-level accuracy with single-person speed.`
    },
    {
      id: 5,
      title: "The Silent Killer of Whatnot Success: Customer Trust",
      excerpt: "Success on Whatnot isn't about the biggest inventory… It's about repeat buyers. People come back when their orders are correct, arrive quickly, and they feel respected.",
      date: "November 2024",
      readTime: "3 min read",
      content: `People do not come back when:

• Items are missing
• Boxes are messy
• Shipping takes days
• They have to chase you for updates

The tricky part?
When your auction gets busy — mistakes become more likely.

A single wrong parcel can cost:

• A refund
• A return
• A bad review
• A buyer who never returns

The fastest way to grow on Whatnot?

Protect trust.

And trust starts with a packing system that is bulletproof.

Scan2Tray makes every order trackable from the moment it sells —
so your customers stay happy and your audience grows with you, not against you.`
    },
    {
      id: 6,
      title: "From Chaos to Consistency — How Real Sellers Scale on Whatnot",
      excerpt: "Everyone wants to scale. Everyone wants higher auction numbers. But scaling doesn't happen in the auction. It happens in the after-sales process.",
      date: "November 2024",
      readTime: "4 min read",
      content: `If your post-auction workflow takes:

• Hours longer than it should
• Constant guesswork
• Stress and caffeine
• "I'll do the rest tomorrow" energy

Then your business has already hit its limit.

The difference between hobby and business is repeatable systems.

When every item gets scanned.
When every tray is assigned.
When every order is ready to ship.
When customers never need to chase.

That is when your business becomes scalable.

Scan2Tray isn't just a tool.
It's the foundation that lets Whatnot sellers go from 20 orders to 2,000 without chaos.`
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2 sm:gap-3">
              <img
                src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png"
                alt="Scan2Tray"
                className="h-12 sm:h-16 w-auto"
              />
              <span className="text-lg sm:text-2xl font-bold text-gray-900">Scan2Tray</span>
            </div>
            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="hidden sm:inline">Back to Home</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-12 sm:py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-4">
              Whatnot Seller Blog
            </h1>
            <p className="text-xl text-gray-600">
              Tips, strategies, and insights for growing your Whatnot business
            </p>
          </div>

          {/* Blog Posts */}
          <div className="space-y-8">
            {blogPosts.map((post) => (
              <article
                key={post.id}
                className="bg-white rounded-2xl shadow-lg hover:shadow-xl transition-shadow overflow-hidden"
              >
                <div className="p-6 sm:p-8">
                  <div className="flex items-center gap-4 text-sm text-gray-500 mb-4">
                    <div className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      <span>{post.date}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      <span>{post.readTime}</span>
                    </div>
                  </div>

                  <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4 leading-tight">
                    {post.title}
                  </h2>

                  <p className="text-gray-600 mb-6 leading-relaxed">
                    {post.excerpt}
                  </p>

                  <div className="prose prose-lg max-w-none">
                    <div className="text-gray-700 whitespace-pre-line leading-relaxed">
                      {post.content}
                    </div>
                  </div>

                  <div className="mt-8 pt-6 border-t border-gray-200">
                    <button
                      onClick={() => navigate('/signup')}
                      className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors font-semibold"
                    >
                      Start 14-Day Free Trial
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* CTA Section */}
          <div className="mt-16 bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-8 sm:p-12 text-white text-center shadow-2xl">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Ready to Transform Your Order Processing?
            </h2>
            <p className="text-xl text-blue-100 mb-8 max-w-2xl mx-auto">
              Join hundreds of Whatnot sellers who have eliminated post-auction chaos with Scan2Tray
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                onClick={() => navigate('/signup')}
                className="bg-white text-blue-600 px-8 py-4 rounded-lg hover:bg-gray-50 transition-colors text-lg font-semibold shadow-lg"
              >
                Start 1 Month Free Trial
              </button>
              <button
                onClick={() => navigate('/#pricing')}
                className="bg-blue-500 text-white px-8 py-4 rounded-lg hover:bg-blue-400 transition-colors text-lg font-semibold"
              >
                View Pricing
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 mb-4">
              <img
                src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png"
                alt="Scan2Tray"
                className="h-12 w-auto"
              />
              <span className="text-xl font-bold">Scan2Tray</span>
            </div>
            <p className="text-gray-400 text-sm mb-4">
              The modern way to manage your Whatnot order fulfillment.
            </p>
            <div className="flex justify-center gap-6 text-sm text-gray-400">
              <button onClick={() => navigate('/')} className="hover:text-white transition-colors">
                Home
              </button>
              <button onClick={() => navigate('/privacy')} className="hover:text-white transition-colors">
                Privacy
              </button>
              <button onClick={() => navigate('/terms')} className="hover:text-white transition-colors">
                Terms
              </button>
            </div>
            <p className="mt-8 text-sm text-gray-400">
              &copy; 2025 Scan2Tray. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
