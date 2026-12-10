import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Dumbbell,
  Trophy,
  Users,
  Clock,
  Star,
  Shield,
  Sparkles,
  ArrowRight,
  ChevronRight,
  Quote,
  MapPin,
  Phone,
  Mail,
} from 'lucide-react';
import { FacebookIcon, InstagramIcon, TwitterIcon, YoutubeIcon } from '../../components/ui/SocialIcons';
import { cn } from '../../utils/cn';
import Navbar from '../../components/navbar/Navbar';
import Footer from '../../components/footer/Footer';
import HeroThree from '../../components/three/HeroThree';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent } from '../../components/ui/Card';
import { Section, SectionHeader, Container } from '../../components/common/Section';

gsap.registerPlugin(ScrollTrigger);

const features = [
  {
    icon: Trophy,
    title: 'World-Class Facilities',
    description: 'State-of-the-art equipment, Olympic-standard pools, and specialized training zones for every fitness goal.',
  },
  {
    icon: Users,
    title: 'Expert Trainers',
    description: 'Certified professionals with Olympic and championship experience. Personalized programs for every level.',
  },
  {
    icon: Clock,
    title: '24/7 Access',
    description: 'Train on your schedule. Our facilities never close, giving you the freedom to workout anytime.',
  },
  {
    icon: Shield,
    title: 'Premium Amenities',
    description: 'Sauna, steam rooms, recovery lounges, nutrition bar, and pro-shop. Everything you need under one roof.',
  },
];

const facilities = [
  {
    name: 'Strength Zone',
    description: 'Olympic platforms, power racks, dumbbells up to 200lbs, and plate-loaded machines.',
    icon: Dumbbell,
    color: '#D0F529',
  },
  {
    name: 'Cardio Theater',
    description: 'Latest tech treadmills, bikes, rowers with entertainment screens and virtual courses.',
    icon: Sparkles,
    color: '#CAEF41',
  },
  {
    name: 'Functional Training',
    description: 'Battle ropes, sleds, kettlebells, TRX rigs, and open turf for dynamic movement.',
    icon: Trophy,
    color: '#D0F529',
  },
  {
    name: 'Recovery Suite',
    description: 'Normatec compression, Theragun stations, cryotherapy, and guided stretching area.',
    icon: Shield,
    color: '#CAEF41',
  },
  {
    name: 'Group Studios',
    description: 'HIIT, Yoga, Spin, Pilates, and Boxing classes led by master instructors daily.',
    icon: Users,
    color: '#D0F529',
  },
  {
    name: 'Aquatics Center',
    description: 'Olympic pool, hydrotherapy jets, lap lanes, and aqua fitness classes year-round.',
    icon: Sparkles,
    color: '#CAEF41',
  },
];

const programs = [
  {
    name: 'BUILD',
    focus: 'Muscle & Strength',
    duration: '12 Weeks',
    level: 'All Levels',
    description: 'Progressive overload programming with periodized mesocycles for maximum hypertrophy.',
    features: ['Compound Focus', 'Volume Cycling', 'Deload Weeks', 'Nutrition Guide'],
    color: '#D0F529',
  },
  {
    name: 'PERFORM',
    focus: 'Athletic Performance',
    duration: '16 Weeks',
    level: 'Intermediate+',
    description: 'Explosive power, speed, and agility training for competitive athletes and aspiring pros.',
    features: ['Plyometrics', 'Speed Drills', 'Mobility Flow', 'Recovery Protocols'],
    color: '#CAEF41',
  },
  {
    name: 'TRANSFORM',
    focus: 'Fat Loss & Conditioning',
    duration: '10 Weeks',
    level: 'Beginner Friendly',
    description: 'Metabolic conditioning combined with resistance training for sustainable body recomposition.',
    features: ['HIIT Sessions', 'Steady State', 'Habit Coaching', 'Progress Tracking'],
    color: '#D0F529',
  },
  {
    name: 'MASTERY',
    focus: 'Skill Acquisition',
    duration: 'Ongoing',
    level: 'Advanced',
    description: 'Gymnastics, Olympic lifting, and advanced calisthenics. Master your bodyweight.',
    features: ['Skill Progressions', 'Technique Analysis', 'Monthly Seminars', 'Community Access'],
    color: '#CAEF41',
  },
];

const trainers = [
  {
    name: 'Marcus Steele',
    role: 'Head Strength Coach',
    specialty: 'Powerlifting & Strength',
    experience: '15+ Years',
    certifications: ['CSCS', 'USAW L2', 'PhD Exercise Science'],
    image: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=400&h=400&fit=crop&crop=face',
    accent: '#D0F529',
  },
  {
    name: 'Elena Rodriguez',
    role: 'Performance Director',
    specialty: 'Sports Performance',
    experience: '12+ Years',
    certifications: ['CSCS', 'EXOS XPS', 'Olympic Coach'],
    image: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=400&fit=crop&crop=face',
    accent: '#CAEF41',
  },
  {
    name: 'David Chen',
    role: 'Movement Specialist',
    specialty: 'Mobility & Rehab',
    experience: '10+ Years',
    certifications: ['DPT', 'FRCms', 'PPSC'],
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop&crop=face',
    accent: '#D0F529',
  },
  {
    name: 'Sarah Mitchell',
    role: 'Group Fitness Lead',
    specialty: 'HIIT & Conditioning',
    experience: '8+ Years',
    certifications: ['ACE', 'NASM CPT', 'Precision Nutrition'],
    image: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&h=400&fit=crop&crop=face',
    accent: '#CAEF41',
  },
];

const whyChoose = [
  {
    icon: Trophy,
    title: 'Proven Results',
    description: '10,000+ transformations. Our science-backed methodology delivers measurable outcomes for every member.',
    stat: '94%',
    statLabel: 'Goal Achievement Rate',
  },
  {
    icon: Users,
    title: 'Elite Coaching',
    description: 'Our trainers hold 50+ certifications combined. Olympic experience, PhD-level expertise, real-world results.',
    stat: '50+',
    statLabel: 'Elite Certifications',
  },
  {
    icon: Shield,
    title: 'Premium Experience',
    description: 'From biometric check-in to personalized recovery. Every detail engineered for the discerning athlete.',
    stat: '24/7',
    statLabel: 'Unlimited Access',
  },
  {
    icon: Sparkles,
    title: 'Community Driven',
    description: 'Join 5,000+ members who push each other. Challenges, events, and a culture of accountability.',
    stat: '5K+',
    statLabel: 'Active Members',
  },
];

const testimonials = [
  {
    quote: "FITZONE completely changed my relationship with training. The coaches don't just count reps—they teach you how to move. I've added 100lbs to my total in 8 months.",
    author: 'James Patterson',
    role: 'Competitive Powerlifter',
    initial: 'JP',
    accent: '#D0F529',
  },
  {
    quote: "As a professional athlete, I've trained at facilities worldwide. FITZONE's recovery suite and performance tracking are genuinely world-class. It's my home base now.",
    author: 'Maria Santos',
    role: 'Olympic Sprinter',
    initial: 'MS',
    accent: '#CAEF41',
  },
  {
    quote: "I walked in intimidated and out of shape. Two years later, I'm coaching others. The community here doesn't just accept you—they elevate you. Best decision of my life.",
    author: 'David Kim',
    role: 'Transformation Coach',
    initial: 'DK',
    accent: '#D0F529',
  },
];

const stats = [
  { value: '50,000+', label: 'Members Transformed' },
  { value: '500+', label: 'Certified Trainers' },
  { value: '50+', label: 'Locations Worldwide' },
  { value: '99%', label: 'Member Satisfaction' },
];

const membershipPlans = [
  {
    name: 'Monthly',
    duration: '1 Month',
    price: 149,
    popular: false,
    features: [
      'Full gym access 24/7',
      'All group classes included',
      'Locker room & amenities',
      'Mobile app access',
      'Guest pass (1/month)',
    ],
    cta: 'Start Monthly',
  },
  {
    name: 'Half Year',
    duration: '6 Months',
    price: 799,
    popular: true,
    savings: 'Save 10%',
    features: [
      'Everything in Monthly',
      'Quarterly fitness assessment',
      'Personalized program (1)',
      'Priority class booking',
      'Guest passes (3/month)',
      'Recovery suite access',
    ],
    cta: 'Most Popular',
  },
  {
    name: 'Annual',
    duration: '1 Year',
    price: 1499,
    popular: false,
    savings: 'Save 16%',
    features: [
      'Everything in Half Year',
      'Monthly fitness assessments',
      'Personalized programs (4/year)',
      'Unlimited guest passes',
      'Free nutrition consultation',
      'Pro shop discount 20%',
      'Exclusive member events',
    ],
    cta: 'Best Value',
  },
];

export default function Home() {
  const heroRef = useRef(null);
  const statsRef = useRef(null);
  const ctaRef = useRef(null);

  useEffect(() => {
    const heroTimeline = gsap.timeline({ defaults: { ease: 'power3.out' } });

    heroTimeline
      .from('.hero-title', { y: 60, opacity: 0, duration: 1 })
      .from('.hero-subtitle', { y: 30, opacity: 0, duration: 0.8 }, '-=0.6')
      .from('.hero-badge', { scale: 0.8, opacity: 0, duration: 0.6 }, '-=0.4')
      .from('.hero-buttons > *', { y: 30, opacity: 0, duration: 0.6, stagger: 0.1 }, '-=0.3')
      .from('.hero-stats > *', { y: 20, opacity: 0, duration: 0.5, stagger: 0.08 }, '-=0.2');

    ScrollTrigger.create({
      trigger: '.section-animate',
      start: 'top 80%',
      onEnter: () => gsap.from('.section-animate', { y: 50, opacity: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out' }),
      once: true,
    });

    const statElements = gsap.utils.toArray('.stat-item');
    statElements.forEach((el, i) => {
      gsap.from(el, {
        scrollTrigger: {
          trigger: el,
          start: 'top 85%',
          once: true,
        },
        y: 40,
        opacity: 0,
        duration: 0.6,
        delay: i * 0.1,
        ease: 'power3.out',
      });
    });

    return () => {
      ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, []);

  return (
    <div className="min-h-screen bg-background text-text flex flex-col">
      <Navbar />

      <main className="flex-1">
        <section className="relative min-h-screen flex items-center justify-center overflow-hidden" aria-labelledby="hero-title">
          <HeroThree className="absolute inset-0 -z-10" />

          <div className="container relative z-10 pt-32 pb-20">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8 }}
              className="text-center max-w-4xl mx-auto"
            >
              <motion.div className="hero-badge mb-6" style={{ willChange: 'transform, opacity' }}>
                <Badge variant="popular" className="text-sm px-4 py-1.5">
                  <span className="relative flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                    NEW: 3D Interactive Tour Available
                  </span>
                </Badge>
              </motion.div>

              <motion.h1
                id="hero-title"
                className="hero-title text-5xl md:text-6xl lg:text-7xl font-bold leading-[1.1] tracking-tight mb-6"
                style={{ willChange: 'transform, opacity' }}
              >
                FORGE YOUR{' '}
                <span className="text-gradient">LIMITS.</span>
              </motion.h1>

              <motion.p
                className="hero-subtitle text-lg md:text-xl lg:text-2xl text-muted-text max-w-2xl mx-auto mb-10 leading-relaxed"
                style={{ willChange: 'transform, opacity' }}
              >
                Train harder. Build strength. Become unstoppable at the world's most advanced fitness destination.
              </motion.p>

              <motion.div
                className="hero-buttons flex flex-col sm:flex-row items-center justify-center gap-4 mb-16"
                style={{ willChange: 'transform, opacity' }}
              >
                <Button size="lg" asChild>
                  <Link to="/membership" className="w-full sm:w-auto">START YOUR JOURNEY</Link>
                </Button>
                <Button variant="outline" size="lg" asChild>
                  <Link to="/membership" className="w-full sm:w-auto flex items-center gap-2">
                    EXPLORE MEMBERSHIPS
                    <ChevronRight className="w-5 h-5" aria-hidden="true" />
                  </Link>
                </Button>
              </motion.div>

              <motion.div
                className="hero-stats grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8 max-w-3xl mx-auto pt-8 border-t border-border/50"
                style={{ willChange: 'transform, opacity' }}
              >
                {[
                  { value: '50K+', label: 'Members' },
                  { value: '500+', label: 'Trainers' },
                  { value: '24/7', label: 'Access' },
                  { value: '50+', label: 'Locations' },
                ].map((stat) => (
                  <div key={stat.label} className="text-center">
                    <div className="text-3xl md:text-4xl font-bold text-primary">{stat.value}</div>
                    <div className="text-sm text-muted-text mt-1">{stat.label}</div>
                  </div>
                ))}
              </motion.div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: 1.2 }}
              className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-muted-text animate-bounce"
              style={{ animationDuration: '2s' }}
            >
              <span className="text-xs uppercase tracking-widest">Scroll to explore</span>
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
              </svg>
            </motion.div>
          </div>
        </section>

        <Section id="about" className="section-animate">
          <Container>
            <SectionHeader
              title="About FITZONE"
              subtitle="More than a gym. A movement dedicated to human potential."
            />
            <div className="grid md:grid-cols-2 gap-12 lg:gap-16 items-center">
              <div className="space-y-6">
                <h3 className="text-3xl md:text-4xl font-bold">
                  Where <span className="text-gradient">Science</span> Meets Sweat
                </h3>
                <p className="text-lg text-muted-text leading-relaxed">
                  Founded by former Olympic athletes and exercise scientists, FITZONE was built on a simple belief: everyone deserves access to elite-level training. No guesswork. No gimmicks. Just proven methodology, world-class facilities, and a community that refuses to settle.
                </p>
                <p className="text-muted-text leading-relaxed">
                  From the equipment we select to the coaches we hire, every decision is driven by research and refined by results. We've helped over 50,000 members achieve transformations they once thought impossible.
                </p>
                <div className="flex flex-wrap gap-3 pt-4">
                  {features.slice(0, 2).map((feature) => (
                    <Badge key={feature.title} variant="default" className="gap-2 px-4 py-2 text-sm">
                      <feature.icon className="w-4 h-4" aria-hidden="true" />
                      {feature.title}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="relative">
                <div className="aspect-square rounded-2xl overflow-hidden bg-card border border-border/50">
                  <img
                    src="https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&h=800&fit=crop"
                    alt="FITZONE facility interior showing premium equipment and atmosphere"
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                  />
                </div>
                <div className="absolute -bottom-6 -left-6 md:-bottom-8 md:-left-8 p-6 md:p-8 bg-background/95 backdrop-blur-md border border-border/50 rounded-2xl shadow-glow-lg max-w-xs">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center">
                      <Trophy className="w-7 h-7 text-primary" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="text-3xl font-bold text-text">94%</div>
                      <div className="text-sm text-muted-text">Goal Achievement Rate</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Container>
        </Section>

        <Section id="facilities" className="section-animate">
          <Container>
            <SectionHeader
              title="World-Class Facilities"
              subtitle="Every zone engineered for peak performance. No compromises."
            />
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {facilities.map((facility, index) => (
                <motion.article
                  key={facility.name}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="group card-hover p-6 h-full"
                >
                  <div
                    className="w-14 h-14 rounded-xl flex items-center justify-center mb-5 transition-colors duration-300 group-hover:scale-110"
                    style={{ backgroundColor: `${facility.color}20` }}
                  >
                    <facility.icon className="w-7 h-7" style={{ color: facility.color }} aria-hidden="true" />
                  </div>
                  <h3 className="text-xl font-semibold text-text mb-2 group-hover:text-primary transition-colors">
                    {facility.name}
                  </h3>
                  <p className="text-muted-text leading-relaxed">{facility.description}</p>
                </motion.article>
              ))}
            </div>
          </Container>
        </Section>

        <Section id="programs" variant="narrow" className="section-animate">
          <Container size="narrow">
            <SectionHeader
              title="Training Programs"
              subtitle="Structured, periodized pathways designed by champions. Choose your journey."
            />
            <div className="grid md:grid-cols-2 gap-6">
              {programs.map((program, index) => (
                <motion.article
                  key={program.name}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="group card-hover p-6 h-full relative overflow-hidden"
                >
                  <div
                    className="absolute top-0 left-0 w-full h-1"
                    style={{ background: `linear-gradient(90deg, ${program.color}, transparent)` }}
                  />
                  <div className="flex items-center justify-between mb-4">
                    <Badge variant={program.color === '#D0F529' ? 'popular' : 'default'}>
                      {program.level}
                    </Badge>
                    <span className="text-sm text-muted-text">{program.duration}</span>
                  </div>
                  <h3 className="text-2xl font-bold text-text mb-2">{program.name}</h3>
                  <p className="text-primary font-medium text-sm mb-4">{program.focus}</p>
                  <p className="text-muted-text mb-5 leading-relaxed">{program.description}</p>
                  <ul className="space-y-2 mb-6" role="list">
                    {program.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2 text-sm text-muted-text">
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: program.color }} />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Button variant="outline" className="w-full group-hover:bg-primary group-hover:text-background" asChild>
                    <Link to="/membership">View Details <ChevronRight className="w-4 h-4" aria-hidden="true" /></Link>
                  </Button>
                </motion.article>
              ))}
            </div>
          </Container>
        </Section>

        <Section id="trainers" className="section-animate">
          <Container>
            <SectionHeader
              title="Professional Trainers"
              subtitle="Elite coaches with Olympic credentials. Your goals, their expertise."
            />
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {trainers.map((trainer, index) => (
                <motion.article
                  key={trainer.name}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="group card-hover p-0 h-full"
                >
                  <div className="aspect-[3/4] relative overflow-hidden">
                    <img
                      src={trainer.image}
                      alt={trainer.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    <div className="absolute bottom-0 left-0 right-0 p-5 transform translate-y-full group-hover:translate-y-0 transition-transform duration-300">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: trainer.accent }} />
                        <span className="font-medium text-text">{trainer.specialty}</span>
                      </div>
                    </div>
                  </div>
                  <div className="p-5 space-y-2">
                    <h3 className="text-lg font-semibold text-text">{trainer.name}</h3>
                    <p className="text-sm text-primary font-medium">{trainer.role}</p>
                    <p className="text-xs text-muted-text">{trainer.experience} • {trainer.certifications.join(' • ')}</p>
                  </div>
                </motion.article>
              ))}
            </div>
          </Container>
        </Section>

        <Section id="why-choose" variant="narrow" className="section-animate">
          <Container size="narrow">
            <SectionHeader
              title="Why Choose FITZONE"
              subtitle="The difference is in the details. Every aspect engineered for your success."
            />
            <div className="grid md:grid-cols-2 gap-6">
              {whyChoose.map((item, index) => (
                <motion.article
                  key={item.title}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="card-hover p-6 h-full relative"
                >
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
                    style={{ backgroundColor: `${index % 2 === 0 ? '#D0F52920' : '#CAEF4120'}` }}
                  >
                    <item.icon className="w-6 h-6" style={{ color: index % 2 === 0 ? '#D0F529' : '#CAEF41' }} aria-hidden="true" />
                  </div>
                  <div className="flex items-baseline gap-2 mb-3">
                    <span className="text-4xl font-bold text-primary">{item.stat}</span>
                    <span className="text-sm text-muted-text">{item.statLabel}</span>
                  </div>
                  <h3 className="text-xl font-semibold text-text mb-2">{item.title}</h3>
                  <p className="text-muted-text leading-relaxed">{item.description}</p>
                </motion.article>
              ))}
            </div>
          </Container>
        </Section>

        <Section id="membership-preview" className="section-animate">
          <Container>
            <SectionHeader
              title="Membership Plans"
              subtitle="Simple, transparent pricing. No hidden fees. Cancel anytime."
            />
            <div className="grid md:grid-cols-3 gap-6">
              {membershipPlans.map((plan, index) => (
                <motion.article
                  key={plan.name}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className={cn(
                    'relative card-hover p-6 h-full flex flex-col',
                    plan.popular && 'border-primary/30 shadow-glow'
                  )}
                >
                  {plan.popular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge variant="popular" className="px-3 py-1">MOST POPULAR</Badge>
                    </div>
                  )}
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold text-text mb-1">{plan.name}</h3>
                    <p className="text-muted-text text-sm">{plan.duration}</p>
                  </div>
                  <div className="mb-4">
                    <div className="flex items-baseline gap-1">
                      <span className="text-4xl font-bold text-text">${plan.price}</span>
                      <span className="text-muted-text">/ {plan.duration.toLowerCase()}</span>
                    </div>
                    {plan.savings && (
                      <p className="text-sm text-success mt-1">{plan.savings}</p>
                    )}
                  </div>
                  <ul className="space-y-3 mb-6 flex-1" role="list">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-3 text-sm">
                        <svg className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                        <span className="text-muted-text">{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    variant={plan.popular ? 'primary' : 'outline'}
                    className="w-full"
                    asChild
                  >
                    <Link to="/membership">{plan.cta}</Link>
                  </Button>
                </motion.article>
              ))}
            </div>
            <div className="text-center mt-12">
              <Button variant="ghost" asChild size="lg">
                <Link to="/membership">View All Plans & Details <ChevronRight className="w-5 h-5" aria-hidden="true" /></Link>
              </Button>
            </div>
          </Container>
        </Section>

        <Section id="stats" className="section-animate bg-secondary-bg/50">
          <Container>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              {stats.map((stat, index) => (
                <motion.div
                  key={stat.label}
                  className="stat-item text-center"
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                >
                  <div className="text-4xl md:text-5xl lg:text-6xl font-bold text-primary mb-2">{stat.value}</div>
                  <div className="text-muted-text text-lg">{stat.label}</div>
                </motion.div>
              ))}
            </div>
          </Container>
        </Section>

        <Section id="testimonials" className="section-animate">
          <Container>
            <SectionHeader
              title="Member Stories"
              subtitle="Real transformations from real people. No actors. No scripts."
            />
            <div className="grid md:grid-cols-3 gap-6">
              {testimonials.map((testimonial, index) => (
                <motion.article
                  key={testimonial.author}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="card-hover p-6 h-full relative"
                >
                  <Quote className="w-10 h-10 text-primary/20 mb-4" aria-hidden="true" />
                  <p className="text-text mb-6 leading-relaxed relative z-10">"{testimonial.quote}"</p>
                  <div className="flex items-center gap-4 pt-4 border-t border-border/50">
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-background"
                      style={{ backgroundColor: testimonial.accent }}
                    >
                      {testimonial.initial}
                    </div>
                    <div>
                      <div className="font-semibold text-text">{testimonial.author}</div>
                      <div className="text-sm text-muted-text">{testimonial.role}</div>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          </Container>
        </Section>

        <Section id="cta" ref={ctaRef} className="section-animate relative overflow-hidden">
          <div
            className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-secondary/5"
            aria-hidden="true"
          />
          <div className="relative container text-center max-w-3xl">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
            >
              <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-6">
                Ready to <span className="text-gradient">Transform?</span>
              </h2>
              <p className="text-lg text-muted-text mb-10 max-w-2xl mx-auto leading-relaxed">
                Join 50,000+ members who chose to stop wishing and start forging. Your strongest self is waiting.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Button size="lg" asChild className="w-full sm:w-auto">
                  <Link to="/register">START FREE TRIAL</Link>
                </Button>
                <Button variant="secondary" size="lg" asChild className="w-full sm:w-auto">
                  <Link to="/contact">SCHEDULE TOUR</Link>
                </Button>
              </div>
            </motion.div>
          </div>
        </Section>
      </main>

      <Footer />
    </div>
  );
}