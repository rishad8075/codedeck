/**
 * Static editorial / policy pages served at /pages/:slug
 * All copy and structure live here so the view stays generic.
 */

const PAGES = {
  shipping: {
    title: 'Shipping & Delivery',
    heading: 'Shipping &amp; Delivery',
    bgWord: 'Delivery',
    subheading: 'Every RIFAYI piece is wrapped by hand, checked twice and sent to your door with care.',
    intro:
      'We ship across India from our studio in Mumbai. Orders are usually packed within 24–48 hours on business days and handed to our courier partners the same evening. Once your parcel is on its way, you can follow every step from the order timeline in your profile.',
    sections: [
      {
        id: 'timelines',
        icon: 'bi-truck',
        heading: 'Delivery timelines',
        paragraphs: [
          'Metros such as Mumbai, Delhi, Bengaluru, Hyderabad and Chennai usually receive their orders in 2–4 business days. Tier-2 cities take 3–6 business days, and remote pin codes may take up to 8 business days.',
          'During major sale events, the launch of a new collection or the festive season, packing can take an extra 24–48 hours. We will always keep your order page updated with the latest status.',
        ],
        table: {
          head: ['Destination', 'Standard delivery', 'Dispatch time'],
          rows: [
            ['Mumbai, Delhi, Bengaluru, Hyderabad, Chennai', '2–4 business days', 'Within 24–48 hours'],
            ['Other metro & tier-2 cities', '3–6 business days', 'Within 24–48 hours'],
            ['Rest of India (including north-east & islands)', '4–8 business days', 'Within 24–48 hours'],
          ],
        },
      },
      {
        id: 'charges',
        icon: 'bi-currency-rupee',
        heading: 'Shipping charges',
        paragraphs: [
          'A flat shipping fee of ₹99 applies to orders below ₹2,999. Orders of ₹2,999 and above ship free anywhere in India — the discount appears automatically in your cart and at checkout.',
          'We never charge extra for cash-on-delivery orders, and there are no hidden handling fees. For orders with multiple items, everything ships together whenever possible.',
        ],
        list: [
          'Orders ₹2,999 and above — free shipping',
          'Orders below ₹2,999 — flat ₹99',
          'Cash on Delivery — no additional fee',
        ],
      },
      {
        id: 'tracking',
        icon: 'bi-geo-alt',
        heading: 'Tracking your parcel',
        paragraphs: [
          'After placing your order you will find it under “My Orders” in your profile. The order timeline shows each update: confirmed, processing, shipped and delivered. When your parcel is handed over, the tracking reference is added to the timeline.',
          'If you checked out as a guest, keep the order number shown on your confirmation page — our care team can look up the order and update you at any time.',
        ],
      },
      {
        id: 'cod',
        icon: 'bi-cash-coin',
        heading: 'Cash on Delivery',
        paragraphs: [
          'Cash on Delivery is available on most pin codes. You can pay the courier in cash or by UPI when the parcel arrives. Please keep the exact amount ready where possible.',
          'If a COD parcel is refused or returned undelivered, we may limit COD as a payment option on future orders.',
        ],
        note: 'Prepaid orders are packed first and confirmed instantly — they are the fastest way to get your RIFAYI piece.',
      },
      {
        id: 'returns-info',
        icon: 'bi-box-seam',
        heading: 'Packaging & fragile items',
        paragraphs: [
          'Garments are folded in acid-free tissue and sealed in a water-resistant outer. Accessories such as watches and leather goods travel in padded boxes. If the outer packaging looks damaged at delivery, please note it with the courier and let us know within 24 hours.',
        ],
      },
    ],
    faqs: [
      { q: 'Can I change my delivery address after placing the order?', a: 'If the order has not been marked as shipped, write to us at care@rifayi.com with your order number within 12 hours of placing the order and we will update the address.' },
      { q: 'Do you ship outside India?', a: 'We are currently focused on serving customers across India. International shipping is planned — join the newsletter to hear when it launches.' },
      { q: 'What if I am not available at the time of delivery?', a: 'Our couriers make two attempts before returning the parcel to us. You can reschedule the delivery from the courier’s message or contact our care team.' },
    ],
    cta: {
      title: 'Ready when you are.',
      text: 'Free shipping on every order above ₹2,999.',
      primary: { label: 'Explore the collection', href: '/shop' },
      secondary: { label: 'Read returns policy', href: '/pages/returns' },
    },
  },

  returns: {
    title: 'Returns & Exchanges',
    heading: 'Returns &amp; Exchanges',
    bgWord: 'Returns',
    subheading: 'If a piece isn’t right, we’ll make it right. Easy size exchanges and no-fuss returns.',
    intro:
      'We want you to love what you wear. If something doesn’t fit or doesn’t feel like you expected, you can raise an exchange or return within 7 days of delivery. We keep the process simple and transparent.',
    sections: [
      {
        id: 'eligibility',
        icon: 'bi-patch-check',
        heading: 'What can be returned',
        paragraphs: [
          'Items must be unworn, unwashed and unaltered, with all original tags attached and in the original packaging. Please try garments on indoors and keep the tags on until you are sure.',
        ],
        list: [
          'Raise a request within 7 days of delivery',
          'Garment unworn, unwashed, unaltered, with tags attached',
          'Original packaging included',
          'Excludes: innerwear, socks, altered garments and clearance items marked “Final Sale”',
        ],
      },
      {
        id: 'how-it-works',
        icon: 'bi-arrow-repeat',
        heading: 'How to raise a request',
        paragraphs: [
          'Sign in to your account, open the order under “My Orders” and choose the item you wish to exchange or return. Our team reviews the request within 24 hours and arranges a reverse pickup where available, or shares a self-ship address.',
          'For guest orders, write to care@rifayi.com with your order number and the reason for return. We will guide you from there.',
        ],
      },
      {
        id: 'exchanges',
        icon: 'bi-arrow-left-right',
        heading: 'Size exchanges',
        paragraphs: [
          'The first size exchange on every order is free — we pick up the original and send the new size at no extra cost, subject to stock availability. If the size you want is sold out, we will offer a full refund or a store credit of 105% of the item value.',
          'Exchanges are dispatched once the original piece passes quality checks at our studio, usually within 2–3 business days after pickup.',
        ],
      },
      {
        id: 'refunds',
        icon: 'bi-wallet2',
        heading: 'Refund timelines',
        paragraphs: [
          'For prepaid orders, refunds are initiated within 24 hours of the returned item passing inspection. The amount reaches your original payment method in 5–7 business days, depending on your bank.',
          'Cash-on-Delivery orders are refunded to your bank account or UPI — our team will reach out to confirm the details. Shipping fees are refunded only when the return is due to a damaged, defective or incorrect item.',
        ],
        table: {
          head: ['Payment method', 'Refund mode', 'Time to reflect'],
          rows: [
            ['UPI / Cards / Net Banking (Razorpay)', 'Original payment method', '5–7 business days'],
            ['Cash on Delivery', 'Bank transfer or UPI', '5–7 business days after details are confirmed'],
            ['Store credit (optional)', 'RIFAYI credit', 'Same day'],
          ],
        },
      },
      {
        id: 'damaged',
        icon: 'bi-exclamation-triangle',
        heading: 'Damaged or wrong item received',
        paragraphs: [
          'Please email us within 48 hours of delivery with your order number, a photo of the item and the outer packaging. We will arrange an immediate replacement or a full refund, and cover return shipping — no questions asked.',
        ],
        note: 'Never accept a parcel that looks tampered with on the outside. If it has been opened or is damaged, note it with the courier and contact us.',
      },
    ],
    faqs: [
      { q: 'Can I exchange an item for a different product?', a: 'A size exchange is straightforward. To swap for a completely different product, we suggest returning the item for a refund or store credit and placing a new order — this is the fastest way to secure the piece you want.' },
      { q: 'Do you charge for return pickup?', a: 'The first size exchange on each order is always free. For returns, a reverse pickup fee of ₹99 may be deducted from the refund where pickup is available. Self-ship returns are not charged this fee.' },
      { q: 'Is store credit better than a refund?', a: 'When you have purchased a non-returnable item, store credit can be used on any future order. In some cases, we may offer a small bonus on store credit — check with our care team.' },
    ],
    cta: {
      title: 'Need help with a return?',
      text: 'Our care team replies within one business day.',
      primary: { label: 'Contact us', href: '/pages/contact' },
      secondary: { label: 'Go to my orders', href: '/profile#orders' },
    },
  },

  'size-guide': {
    title: 'Size Guide',
    heading: 'Size &amp; Fit Guide',
    bgWord: 'Size Guide',
    subheading: 'How a RIFAYI piece should fit — measured by hand, with room to breathe.',
    intro:
      'Our garments are cut for a clean, contemporary silhouette: smart enough for the boardroom, relaxed enough for the weekend. Use the charts below as a guide, and when you are between two sizes, size up for a relaxed fit or down for a sharper one. Each product page lists the fit for that particular piece.',
    sections: [
      {
        id: 'how-to-measure',
        icon: 'bi-rulers',
        heading: 'How to measure',
        paragraphs: [
          'Measure over light clothing and keep the tape snug but not tight. For the chest, wrap the tape around the fullest part of your chest, under your arms and across your shoulder blades. For the waist, measure around your natural waistline — just above the hip bone — keeping one finger between the tape and your body.',
          'For shirts, the sleeve is measured from the shoulder seam to the wrist. For trousers, measure the inseam along the inside of your leg from the crotch to the hem.',
        ],
        list: [
          'Chest: fullest part of the chest, under the arms',
          'Waist: natural waistline, just above the hip bone',
          'Shoulder: across the back, seam to seam',
          'Inseam: from crotch to hem along the inside of the leg',
        ],
      },
      {
        id: 'tops',
        icon: 'bi-person-standing',
        heading: 'Shirts, T-shirts & knitwear',
        paragraphs: ['All measurements are in inches. Body measurements are shown, not the garment’s — the cut is built on top.'],
        table: {
          head: ['Size', 'Chest', 'Waist', 'Shoulder', 'Shirt length'],
          rows: [
            ['S', '38', '31–33', '17.0', '28.5'],
            ['M', '40', '33–35', '17.5', '29.5'],
            ['L', '42', '35–37', '18.0', '30.0'],
            ['XL', '44', '37–39', '18.5', '30.5'],
            ['XXL', '46', '39–42', '19.0', '31.0'],
          ],
        },
        note: 'Oxford shirts and formal shirts run true to size with a tailored fit. Knitwear and T-shirts are cut with a little more ease.',
      },
      {
        id: 'bottoms',
        icon: 'bi-person-standing-dress',
        heading: 'Trousers & denim',
        paragraphs: ['Waist sizes are listed in inches and correspond to your natural waist measurement.'],
        table: {
          head: ['Size', 'Waist', 'Hip', 'Inseam', 'Regular fit'],
          rows: [
            ['30', '30–31', '37–38', '32', 'Slim'],
            ['32', '32–33', '39–40', '32', 'Slim'],
            ['34', '34–35', '41–42', '32', 'Regular'],
            ['36', '36–37', '43–44', '32', 'Regular'],
            ['38', '38–39', '45–46', '32', 'Relaxed'],
          ],
        },
      },
      {
        id: 'outerwear',
        icon: 'bi-thermometer-half',
        heading: 'Outerwear & blazers',
        paragraphs: ['Leave room for a sweater or blazer underneath when choosing your coat size. Blazers are cut with a soft shoulder and a slightly tapered waist.'],
        table: {
          head: ['Size', 'Chest (jacket)', 'Waist', 'Overcoat chest', 'Sleeve length'],
          rows: [
            ['S (38)', '38–39', '32–33', '40–41', '24.5'],
            ['M (40)', '40–41', '34–35', '42–43', '25.0'],
            ['L (42)', '42–43', '36–37', '44–45', '25.5'],
            ['XL (44)', '44–45', '38–39', '46–47', '26.0'],
            ['XXL (46)', '46–47', '40–42', '48–50', '26.5'],
          ],
        },
      },
      {
        id: 'beyond-size',
        icon: 'bi-chat-heart',
        heading: 'Between sizes? Let us help.',
        paragraphs: [
          'Our stylists are happy to compare the exact measurements of two sizes for the piece you are eyeing. Drop a line at care@rifayi.com or use the contact page and include the product name — we usually reply within one business day.',
        ],
      },
    ],
    faqs: [
      { q: 'Do the garments shrink after washing?', a: 'Our yarns and fabrics are pre-shrunk at the mill, so shrinkage is minimal. Wash cold and dry in shade to keep colours rich and fibres intact.' },
      { q: 'What does “tailored fit” mean?', a: 'A tailored fit follows the natural line of the body with a defined shoulder and a slightly shaped waist. It is not tight — there is room for movement and an athletic build should consider sizing up.' },
      { q: 'Do accessories have a size?', a: 'Socks and belts are sized S–M and L–XL; belts list the waist range on the product page. Wallets, watches, caps and scarves are one size.' },
    ],
    cta: {
      title: 'Done measuring?',
      text: 'Find your next wardrobe essential.',
      primary: { label: 'Shop the collection', href: '/shop' },
      secondary: { label: 'Talk to a stylist', href: '/pages/contact' },
    },
  },

  about: {
    title: 'Our Story',
    heading: 'The House of <em>RIFAYI</em>',
    bgWord: 'RIFAYI',
    subheading: 'Considered menswear, made to be worn for decades — not a season.',
    eyebrow: 'Since 2018 · Mumbai',
    intro:
      'RIFAYI began with a simple frustration: it was hard to find well-made menswear that felt modern without shouting. A decade of fast fashion had left wardrobes full of clothes and short of pieces worth keeping. We set out to build the opposite — a small, tightly edited house of essentials, made from honest fabrics by tailors who care.',
    sections: [
      {
        id: 'philosophy',
        icon: 'bi-compass',
        heading: 'Our philosophy',
        paragraphs: [
          'We believe style is quiet confidence. A sharp collar, a good shoulder line, a trouser that breaks in the right place. These details are not loud, but they change how you carry yourself. Every RIFAYI piece starts with the fit — drafted, worn and redrafted until it feels natural.',
          'We design in small collections and revisit them season after season, improving the fabric or refining the cut instead of chasing trends. If a piece isn’t worth making better than what already exists, we don’t make it.',
        ],
      },
      {
        id: 'craft',
        icon: 'bi-scissors',
        heading: 'Craft & materials',
        paragraphs: [
          'Our shirting comes from long-staple cotton mills in Tamil Nadu, our merino and cashmere yarns are spun by family-run spinners with generations of expertise, and our leather goods are finished by hand in Kanpur.',
        ],
        list: [
          'Long-staple and organic cotton shirting',
          'Merino wool and cashmere knits',
          'Full-grain vegetable-tanned leather',
          'Buttons made from real shell and corozo nut',
          'Small-batch tailoring with a quality check on every piece',
        ],
      },
      {
        id: 'people',
        icon: 'bi-people',
        heading: 'The people behind it',
        paragraphs: [
          'We are a small team of designers, tailors, packers and care specialists based in Mumbai. We work directly with the units that cut and stitch our garments, paying fair wages and visiting regularly. Nothing leaves our studio without being checked by hand.',
          'Our packaging is plastic-free: recycled kraft paper, tissue and a cotton dust bag for outerwear and knitwear that you can use again.',
        ],
      },
      {
        id: 'promise',
        icon: 'bi-shield-check',
        heading: 'The RIFAYI promise',
        paragraphs: [
          'Every piece is made to last, and we stand behind it. If a seam gives way or a button comes loose within a year of purchase, we will repair or replace it. If you need a size exchange, the first one is on us. And if you simply don’t love it, you have seven days to send it back.',
        ],
        note: 'Good clothes should be kept. Repair them, care for them, and they will keep giving back.',
      },
    ],
    faqs: [],
    cta: {
      title: 'Explore the wardrobe.',
      text: 'Start with the pieces our customers return to again and again.',
      primary: { label: 'Shop best sellers', href: '/shop?sort=popular' },
      secondary: { label: 'Browse new arrivals', href: '/shop?tag=new' },
    },
  },

  contact: {
    title: 'Contact Us',
    heading: 'Contact <em>Us</em>',
    bgWord: 'Contact',
    subheading: 'Questions about a product, an order or a fit? A real person will get back to you.',
    intro:
      'Our care team is available Monday to Saturday, 10:00 am to 6:00 pm IST. We usually reply within one business day — most messages are answered the same day.',
    cards: [
      { icon: 'bi-envelope', title: 'Email us', lines: ['care@rifayi.com', 'For orders, returns and product questions'], href: 'mailto:care@rifayi.com', linkLabel: 'Write to us' },
      { icon: 'bi-telephone', title: 'Call the studio', lines: ['+91 98765 43210', 'Mon–Sat · 10:00 am – 6:00 pm IST'], href: 'tel:+919876543210', linkLabel: 'Call now' },
      { icon: 'bi-whatsapp', title: 'WhatsApp', lines: ['+91 98765 43210', 'Share your order number for quick help'], href: 'https://wa.me/919876543210', linkLabel: 'Message us' },
      { icon: 'bi-geo-alt', title: 'Visit the studio', lines: ['RIFAYI Studio, 2nd Floor', 'Linking Road, Bandra West', 'Mumbai 400050'], href: 'https://maps.google.com/?q=Linking+Road+Bandra+West+Mumbai', linkLabel: 'Get directions' },
    ],
    sections: [
      {
        id: 'order-help',
        icon: 'bi-bag-check',
        heading: 'Before you write: order queries',
        paragraphs: [
          'For anything related to an existing order, including tracking, cancellations, returns and exchanges, you will get the fastest help from your account. Sign in and open the order under “My Orders” — the status, timeline and available actions are all there.',
          'If you are writing to us about an order, include your order number (it looks like RIF-20260101-1234) so we can look it up straight away.',
        ],
        list: [
          'Tracking a parcel: check the order timeline in your profile',
          'Cancel an order: available from the order page until it is shipped',
          'Return or exchange: raise it from the order page within 7 days',
        ],
      },
      {
        id: 'styling',
        icon: 'bi-stars',
        heading: 'Styling & fit advice',
        paragraphs: [
          'Unsure which size to pick or whether a piece suits an occasion? Tell us your measurements, the product you are considering and where you plan to wear it. Our stylists will recommend the right size and suggest complementary pieces.',
        ],
      },
      {
        id: 'press',
        icon: 'bi-megaphone',
        heading: 'Press, partnerships & wholesale',
        paragraphs: [
          'For collaborations, stockist enquiries or press kits, write to hello@rifayi.com and we’ll point you to the right person.',
        ],
      },
    ],
    faqs: [
      { q: 'How long does it take to get a reply?', a: 'We reply to most emails within one business day. During sale events it can take up to 48 hours.' },
      { q: 'Can I visit the studio without an appointment?', a: 'Our studio is a workspace rather than a retail store, so visits are by appointment only. Write to us or call ahead and we will be happy to arrange a fitting.' },
    ],
    cta: {
      title: 'Still need a hand?',
      text: 'Browse common questions or start a return from your orders.',
      primary: { label: 'Read the size guide', href: '/pages/size-guide' },
      secondary: { label: 'Returns & exchanges', href: '/pages/returns' },
    },
  },

  privacy: {
    title: 'Privacy Policy',
    heading: 'Privacy Policy',
    bgWord: 'Privacy',
    subheading: 'Last updated: January 2026',
    intro:
      'RIFAYI respects your privacy. This policy explains what information we collect when you use our website, why we collect it, and the choices you have. We keep it plain and we collect only what we need to serve you well.',
    sections: [
      {
        id: 'information',
        icon: 'bi-database',
        heading: 'Information we collect',
        paragraphs: [
          'We collect information you provide directly — such as your name, email address, phone number, delivery addresses, order history and messages to our care team. When you create an account we store your name, email and a securely hashed password.',
          'We also collect some information automatically when you visit, such as your device type, browser, pages viewed and the approximate region derived from your IP address. This helps us improve the site and keep it secure.',
        ],
        list: [
          'Account details: name, email, hashed password, saved addresses',
          'Order details: items purchased, delivery address, payment status and reference IDs',
          'Payment data: handled by Razorpay — we never see or store full card numbers',
          'Marketing: your email address if you subscribe to the newsletter',
          'Technical data: cookies and similar technologies that keep your cart and session working',
        ],
      },
      {
        id: 'how-we-use',
        icon: 'bi-gear',
        heading: 'How we use your information',
        paragraphs: [
          'We use your information to process orders, deliver your purchases, provide customer care, prevent fraud and maintain your account. With your consent or a legitimate interest, we may also send you emails about new arrivals, offers and style notes — you can unsubscribe at any time from the link in every email.',
        ],
        list: [
          'Fulfilling and delivering your orders',
          'Maintaining your cart, wishlist and session',
          'Improving our products, website and service',
          'Sending newsletters you have opted in to',
          'Complying with legal and tax obligations',
        ],
      },
      {
        id: 'sharing',
        icon: 'bi-share',
        heading: 'When we share information',
        paragraphs: [
          'We do not sell your personal information. We share it only with trusted partners who help us run RIFAYI, and only to the extent needed: payment processors such as Razorpay, courier and logistics partners, email and hosting providers, and analytics services. Where required, we may disclose information to comply with the law or protect our rights.',
        ],
      },
      {
        id: 'cookies',
        icon: 'bi-cookie',
        heading: 'Cookies',
        paragraphs: [
          'Our site uses essential cookies and similar technologies to keep you signed in, remember your cart and store preferences such as dark mode. We may also use limited analytics to understand how the site is used. You can control cookies through your browser settings, though disabling essential cookies may affect how the site works.',
        ],
      },
      {
        id: 'your-rights',
        icon: 'bi-person-check',
        heading: 'Your choices and rights',
        paragraphs: [
          'You can review and update your account details at any time from your profile. You may ask us to correct inaccurate information, delete your account, or stop sending you marketing emails. To make a request, email privacy@rifayi.com — we will respond within 30 days.',
          'We keep your information for as long as your account is active or as needed to fulfil orders and meet our legal obligations.',
        ],
      },
      {
        id: 'contact',
        icon: 'bi-envelope',
        heading: 'Contact us',
        paragraphs: [
          'If you have questions about this policy or how your data is handled, write to our privacy team at privacy@rifayi.com or by post to RIFAYI Studio, 2nd Floor, Linking Road, Bandra West, Mumbai 400050, India.',
        ],
      },
    ],
    faqs: [],
  },

  terms: {
    title: 'Terms of Service',
    heading: 'Terms of Service',
    bgWord: 'Terms',
    subheading: 'Last updated: January 2026',
    intro:
      'These terms govern your use of the RIFAYI website and the purchase of products from us. By browsing or placing an order you agree to them. Please read them alongside our Privacy Policy, Shipping Policy and Returns Policy.',
    sections: [
      {
        id: 'use-of-site',
        icon: 'bi-globe2',
        heading: 'Using our website',
        paragraphs: [
          'You may use this website for personal, non-commercial purposes. You agree not to misuse the site — including attempting to access restricted areas, interfering with its operation, scraping content at scale or placing fraudulent orders. Product descriptions, photography and brand assets belong to RIFAYI and may not be reproduced without written permission.',
        ],
      },
      {
        id: 'account',
        icon: 'bi-person-lock',
        heading: 'Your account',
        paragraphs: [
          'You are responsible for keeping your login details confidential and for activity that happens under your account. Please tell us immediately if you suspect unauthorised access. We may suspend accounts that we reasonably believe are being used fraudulently or in breach of these terms.',
        ],
      },
      {
        id: 'orders',
        icon: 'bi-receipt',
        heading: 'Orders and pricing',
        paragraphs: [
          'All prices are shown in Indian Rupees (₹) and include applicable taxes unless stated otherwise. An order is confirmed only once you receive a confirmation and the payment is authorised (for prepaid orders). We reserve the right to cancel an order if an item is out of stock, a pricing or description error has occurred, or we suspect fraud — any payment received will be refunded in full.',
          'Coupon codes are subject to the conditions shown at checkout, can be withdrawn at any time and cannot be exchanged for cash. Unless stated otherwise, only one coupon may be applied per order.',
        ],
        list: [
          'Prices include applicable GST',
          'Orders are confirmed after payment authorisation or COD selection',
          'We may cancel and refund orders affected by errors or stock issues',
          'Offers and coupons are subject to their stated terms and availability',
        ],
      },
      {
        id: 'shipping-returns',
        icon: 'bi-truck',
        heading: 'Shipping, returns and exchanges',
        paragraphs: [
          'Delivery timelines are estimates and not guaranteed. Risk passes to you on delivery. Returns and exchanges are governed by our Returns Policy — in short, you have 7 days to request a return or size exchange on eligible unworn items in original condition.',
        ],
      },
      {
        id: 'liability',
        icon: 'bi-shield-exclamation',
        heading: 'Limitation of liability',
        paragraphs: [
          'Nothing in these terms limits liability that cannot be limited by law. Otherwise, our total liability for any claim relating to an order is limited to the amount you paid for that order. We are not responsible for indirect or consequential losses. Colours may appear slightly different on different screens — we try to show every product accurately.',
        ],
      },
      {
        id: 'law',
        icon: 'bi-bank',
        heading: 'Governing law',
        paragraphs: [
          'These terms are governed by the laws of India. Any dispute will be subject to the exclusive jurisdiction of the courts in Mumbai, Maharashtra. If any provision is found unenforceable, the remaining provisions continue to apply.',
        ],
      },
      {
        id: 'changes',
        icon: 'bi-pencil-square',
        heading: 'Changes to these terms',
        paragraphs: [
          'We may update these terms from time to time. The “last updated” date above shows when they were last revised. Continuing to use the site after changes means you accept the updated terms.',
        ],
      },
    ],
    faqs: [],
  },
};

exports.contentPage = (req, res) => {
  const slug = String(req.params.slug || '').toLowerCase();
  const page = PAGES[slug];
  if (!page) {
    return res.status(404).render('pages/404', {
      title: 'Page not found — RIFAYI',
      pageClass: 'page-error',
    });
  }
  return res.render('pages/content', {
    title: `${page.title} — RIFAYI`,
    pageClass: `page-content page-content--${slug}`,
    page,
    slug,
  });
};

exports.PAGES = PAGES;
