import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { User, ArrowLeft } from "lucide-react";

const UserSignup = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    businessCode: ""
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (formData.password !== formData.confirmPassword) {
      toast.error("Passwords don't match");
      return;
    }

    if (formData.password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    if (!formData.fullName.trim()) {
      toast.error("Please enter your full name");
      return;
    }

    if (!formData.businessCode.trim() || !formData.businessCode.startsWith('BIZ-')) {
      toast.error("Please enter a valid business code starting with BIZ-");
      return;
    }

    setLoading(true);

    try {
      // Verify business code exists
      const { data: businessData, error: businessError } = await supabase
        .from('businesses')
        .select('id')
        .eq('business_code', formData.businessCode.toUpperCase())
        .maybeSingle();

      if (businessError) {
        console.error('Business verification error:', businessError);
        throw new Error("Unable to verify business code. Please try again.");
      }

      if (!businessData) {
        throw new Error("Business code not found. Please check with your business and try again.");
      }

      // Sign up the user
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          emailRedirectTo: `${window.location.origin}/user/chat`
        }
      });

      if (signUpError) {
        console.error('Auth signup error:', signUpError);
        if (signUpError.message.includes('already registered')) {
          throw new Error("This email is already registered. Please sign in instead.");
        }
        throw new Error(signUpError.message || "Failed to create account");
      }
      
      if (!authData.user) {
        throw new Error("Account creation failed. Please try again.");
      }

      // Create user profile
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({
          id: authData.user.id,
          business_id: businessData.id,
          email: formData.email,
          full_name: formData.fullName,
          user_type: 'user'
        });

      if (profileError) {
        console.error('Profile creation error:', profileError);
        // Clean up auth user if profile creation fails
        await supabase.auth.signOut();
        throw new Error("Failed to create user profile. Please try again.");
      }

      // Create default chat preference
      const { error: prefError } = await supabase
        .from('chat_preferences')
        .insert({
          business_id: businessData.id,
          user_id: authData.user.id,
          use_ai_reply: true
        });

      if (prefError) {
        console.error('Chat preference creation error:', prefError);
        // Don't fail signup if preference creation fails - it can be created later
        console.warn('Chat preference not created, but signup succeeded');
      }

      toast.success("Account created successfully!");
      navigate('/user/chat');
      
    } catch (error: any) {
      console.error('Signup error:', error);
      toast.error(error.message || "Failed to create account");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5 p-4">
      <Card className="w-full max-w-md p-8 space-y-6 animate-fade-in">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-r from-primary to-primary-glow mb-4">
            <User className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold">Create User Account</h1>
          <p className="text-muted-foreground">Join a business and start chatting</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="businessCode">Business Code</Label>
            <Input
              id="businessCode"
              type="text"
              placeholder="Enter business code (e.g., BIZ-ABC12345)"
              value={formData.businessCode}
              onChange={(e) => setFormData({ ...formData, businessCode: e.target.value.toUpperCase() })}
              required
              maxLength={16}
              className="font-mono"
            />
            <p className="text-xs text-muted-foreground">
              You should have received this code from your business. It starts with "BIZ-".
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="fullName">Full Name</Label>
            <Input
              id="fullName"
              type="text"
              placeholder="Enter your full name"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm Password</Label>
            <Input
              id="confirmPassword"
              type="password"
              placeholder="••••••••"
              value={formData.confirmPassword}
              onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
              required
            />
          </div>

          <Button 
            type="submit" 
            className="w-full bg-gradient-to-r from-primary to-primary-glow hover:shadow-lg hover:shadow-primary/50"
            disabled={loading}
          >
            {loading ? "Creating Account..." : "Create Account"}
          </Button>
        </form>

        <div className="text-center space-y-2">
          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link to="/user/login" className="text-primary hover:underline">
              Sign in
            </Link>
          </p>
          <Link to="/" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary">
            <ArrowLeft className="w-4 h-4 mr-1" />
            Back to home
          </Link>
        </div>
      </Card>
    </div>
  );
};

export default UserSignup;