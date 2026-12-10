import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Dumbbell, Sparkles, Trophy, Shield, Users, ChevronRight } from 'lucide-react';
import Navbar from '../../components/navbar/Navbar';
import Footer from '../../components/footer/Footer';
import { Section, SectionHeader, Container } from '../../components/common/Section';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

const facilities = [
  {
    name: 'Strength Zone',
    description: 'Olympic platforms, power racks, dumbbells up to 200lbs, plate-loaded machines, and specialty bars. The serious lifter\'s sanctuary.',
    icon: Dumbbell,
    color: '#D0F529',
    features: ['12 Olympic Platforms', 'Power Racks & Monolifts', 'Dumbbells 5-200lbs', 'Specialty Bars', 'Plate-Loaded Arsenal', 'Chalk Encouraged'],
    image: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&h=600&fit=crop',
  },
  {
    name: 'Cardio Theater',
    description: 'Latest-generation treadmills, bikes, rowers, and climbers with 24" touchscreens, virtual courses, and entertainment streaming.',
    icon: Sparkles,
    color: '#CAEF41',
    features: ['Woodway Treadmills', 'Assault AirBikes', 'Concept2 Rowers', 'Jacob\'s Ladders', 'Virtual Trails', 'Netflix/YouTube'],
    image: 'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=800&h=600&fit=crop',
  },
  {
    name: 'Functional Training',
    description: 'Open turf, battle ropes, sleds, kettlebells, TRX rigs, plyo boxes, and medicine balls. Train movement, not muscles.',
    icon: Trophy,
    color: '#D0F529',
    features: ['5,000 sq ft Turf', 'Battle Ropes & Sleds', 'Kettlebells 4-48kg', 'TRX & Gymnastic Rings', 'Plyo Boxes', 'Medicine Balls'],
    image: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=800&h=600&fit=crop',
  },
  {
    name: 'Recovery Suite',
    description: 'Normatec compression, Theragun stations, cryotherapy, sauna, steam room, cold plunge, and guided stretching area.',
    icon: Shield,
    color: '#CAEF41',
    features: ['Normatec Boots', 'Theragun Pro Stations', 'Cryotherapy Chamber', 'Infrared Sauna', 'Steam Room', 'Cold Plunge'],
    image: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=800&h=600&fit=crop',
  },
  {
    name: 'Group Studios',
    description: 'Three dedicated studios for HIIT, Yoga, Spin, Pilates, Boxing, and Dance. Master instructors, premium sound, immersive lighting.',
    icon: Users,
    color: '#D0F529',
    features: ['HIIT Studio', 'Yoga/Pilates Studio', 'Spin Theater', 'Boxing Ring', '40+ Classes/Week', 'Master Instructors'],
    image: 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=800&h=600&fit=crop',
  },
  {
    name: 'Aquatics Center',
    description: 'Olympic-length pool, hydrotherapy jets, dedicated lap lanes, aqua fitness classes, and swim coaching year-round.',
    icon: Sparkles,
    color: '#CAEF41',
    features: ['50m Olympic Pool', 'Hydrotherapy Jets', '8 Lap Lanes', 'Aqua Fitness Classes', 'Swim Coaching', 'Family Swim Hours'],
    image: 'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=800&h=600&fit=crop',
  },
];

export default function Facilities() {
  return (
    <div className="min-h-screen bg-background text-text flex flex-col">
      <Navbar />

      <main className="flex-1">
        <section className="relative min-h-[50vh] flex items-center justify-center overflow-hidden bg-gradient-to-b from-background to-secondary-bg">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--primary)/5,_transparent_70%)]" />
          <Container className="relative z-10 text-center">
            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="text-5xl md:text-6xl lg:text-7xl font-bold mb-6"
            >
              World-Class <span className="text-gradient">Facilities</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="text-xl text-muted-text max-w-3xl mx-auto leading-relaxed"
            >
              Every zone engineered for peak performance. No compromises. No crowded floors. Just the best equipment in the best environment.
            </motion.p>
          </Container>
        </section>

        <Section>
          <Container>
            <div className="space-y-12">
              {facilities.map((facility, index) => (
                <motion.article
                  key={facility.name}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="grid lg:grid-cols-2 gap-12 items-center card-hover p-0 overflow-hidden"
                >
                  <div className="relative aspect-video overflow-hidden">
                    <img
                      src={facility.image}
                      alt={`${facility.name} facility`}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-background/80 via-transparent to-transparent" />
                    <div className="absolute bottom-6 left-6 flex items-center gap-3">
                      <div className="w-14 h-14 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${facility.color}20` }}>
                        <facility.icon className="w-7 h-7" style={{ color: facility.color }} aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-2xl font-bold text-text">{facility.name}</h3>
                        <p className="text-sm text-muted-text">{facility.description}</p>
                      </div>
                    </div>
                  </div>
                  <div className="p-8 space-y-6">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${facility.color}20` }}>
                        <facility.icon className="w-6 h-6" style={{ color: facility.color }} aria-hidden="true" />
                      </div>
                      <h3 className="text-2xl font-bold text-text">{facility.name}</h3>
                    </div>
                    <p className="text-muted-text leading-relaxed text-lg">{facility.description}</p>
                    <div className="grid grid-cols-2 gap-3">
                      {facility.features.map((feature) => (
                        <div key={feature} className="flex items-center gap-2 text-sm text-muted-text">
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: facility.color }} />
                          {feature}
                        </div>
                      ))}
                    </div>
                    <Button variant="outline" asChild className="w-full sm:w-auto">
                      <Link to="/membership">View Access Options <ChevronRight className="w-4 h-4" aria-hidden="true" /></Link>
                    </Button>
                  </div>
                </motion.article>
              ))}
            </div>
          </Container>
        </Section>

        <Section id="amenities" variant="narrow" className="bg-secondary-bg/50">
          <Container size="narrow">
            <SectionHeader
              title="Premium Amenities Included"
              subtitle="Every membership unlocks the complete experience."
            />
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { icon: Shield, title: 'Locker Rooms', desc: 'Premium lockers, showers, towels, amenities' },
                { icon: Users, title: 'Guest Passes', desc: 'Bring friends based on your plan tier' },
                { icon: Sparkles, title: 'Recovery Access', desc: 'Sauna, steam, compression, cold plunge' },
                { icon: Trophy, title: 'All Classes', desc: 'Unlimited group fitness with every plan' },
              ].map((amenity, index) => (
                <motion.article
                  key={amenity.title}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="card-hover p-6 text-center"
                >
                  <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <amenity.icon className="w-7 h-7 text-primary" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-semibold text-text mb-2">{amenity.title}</h3>
                  <p className="text-sm text-muted-text">{amenity.desc}</p>
                </motion.article>
              ))}
            </div>
          </Container>
        </Section>

        <Section id="cta" className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-secondary/5" aria-hidden="true" />
          <Container className="relative text-center max-w-3xl">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
            >
              <h2 className="text-4xl md:text-5xl font-bold mb-6">
                See It <span className="text-gradient">For Yourself</span>
              </h2>
              <p className="text-lg text-muted-text mb-10 max-w-2xl mx-auto leading-relaxed">
                Schedule a personalized tour with our team. Experience the atmosphere, test the equipment, meet the community.
              </p>
              <Button size="lg" asChild>
                <Link to="/contact">BOOK YOUR TOUR</Link>
              </Button>
            </motion.div>
          </Container>
        </Section>
      </main>

      <Footer />
    </div>
  );
}