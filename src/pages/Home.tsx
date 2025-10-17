import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowRight, MessageSquare, Users, Zap, Shield } from "lucide-react";
import { Link } from "react-router-dom";

const Home = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent" />
        <div className="container mx-auto px-4 py-20 relative">
          <div className="max-w-4xl mx-auto text-center space-y-8 animate-fade-in">
            <div className="inline-block">
              <span className="px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium">
                Next-Gen Business Communication
              </span>
            </div>
            
            <h1 className="text-5xl md:text-7xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
              Connect Your Business
              <span className="block bg-gradient-to-r from-primary to-primary-glow bg-clip-text text-transparent">
                With Your Customers
              </span>
            </h1>
            
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Powerful chat management platform that lets businesses engage with customers seamlessly. 
              Choose between AI-powered responses or personal touch - you're in control.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
              <Link to="/business/signup">
                <Button size="lg" className="group relative overflow-hidden bg-gradient-to-r from-primary to-primary-glow hover:shadow-lg hover:shadow-primary/50 transition-all duration-300">
                  <span className="relative z-10 flex items-center gap-2">
                    Start Your Business
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </span>
                </Button>
              </Link>
              
              <Link to="/user/signup">
                <Button size="lg" variant="outline" className="border-2 hover:bg-primary/5">
                  Join as User
                </Button>
              </Link>
            </div>
          </div>

          {/* Features Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mt-24 max-w-6xl mx-auto">
            {[
              {
                icon: MessageSquare,
                title: "Smart Chat System",
                description: "Real-time messaging with AI assistance"
              },
              {
                icon: Users,
                title: "Multi-User Support",
                description: "Manage unlimited customers effortlessly"
              },
              {
                icon: Zap,
                title: "AI or Manual",
                description: "Toggle between AI and personal responses"
              },
              {
                icon: Shield,
                title: "Secure & Reliable",
                description: "Enterprise-grade security for your data"
              }
            ].map((feature, index) => (
              <Card 
                key={index} 
                className="p-6 bg-card/50 backdrop-blur border-primary/10 hover:border-primary/30 transition-all duration-300 hover:shadow-lg hover:-translate-y-1 group"
              >
                <feature.icon className="w-10 h-10 mb-4 text-primary group-hover:scale-110 transition-transform" />
                <h3 className="font-semibold text-lg mb-2">{feature.title}</h3>
                <p className="text-sm text-muted-foreground">{feature.description}</p>
              </Card>
            ))}
          </div>

          {/* How It Works */}
          <div className="mt-32 max-w-4xl mx-auto">
            <h2 className="text-4xl font-bold text-center mb-16">How It Works</h2>
            
            <div className="space-y-12">
              <div className="flex flex-col md:flex-row gap-6 items-center">
                <div className="flex-shrink-0 w-16 h-16 rounded-full bg-gradient-to-r from-primary to-primary-glow flex items-center justify-center text-white font-bold text-xl">
                  1
                </div>
                <div>
                  <h3 className="text-2xl font-semibold mb-2">Business Onboarding</h3>
                  <p className="text-muted-foreground">
                    Sign up as a business and receive your unique business code. Share this code with your customers.
                  </p>
                </div>
              </div>

              <div className="flex flex-col md:flex-row gap-6 items-center">
                <div className="flex-shrink-0 w-16 h-16 rounded-full bg-gradient-to-r from-primary to-primary-glow flex items-center justify-center text-white font-bold text-xl">
                  2
                </div>
                <div>
                  <h3 className="text-2xl font-semibold mb-2">Users Join</h3>
                  <p className="text-muted-foreground">
                    Your customers sign up using your business code and can start chatting immediately.
                  </p>
                </div>
              </div>

              <div className="flex flex-col md:flex-row gap-6 items-center">
                <div className="flex-shrink-0 w-16 h-16 rounded-full bg-gradient-to-r from-primary to-primary-glow flex items-center justify-center text-white font-bold text-xl">
                  3
                </div>
                <div>
                  <h3 className="text-2xl font-semibold mb-2">Manage & Respond</h3>
                  <p className="text-muted-foreground">
                    View all conversations in your business dashboard. Toggle between AI responses or reply personally.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* CTA Section */}
          <div className="mt-32 text-center">
            <Card className="p-12 bg-gradient-to-r from-primary/10 via-primary-glow/10 to-primary/10 border-primary/20">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to Transform Your Customer Communication?</h2>
              <p className="text-muted-foreground mb-8 max-w-2xl mx-auto">
                Join hundreds of businesses already using our platform to deliver exceptional customer experiences.
              </p>
              <Link to="/business/signup">
                <Button size="lg" className="bg-gradient-to-r from-primary to-primary-glow hover:shadow-lg hover:shadow-primary/50">
                  Get Started Free
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;