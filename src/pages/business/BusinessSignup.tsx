import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Building2, ArrowLeft } from "lucide-react";

const BusinessSignup = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    businessName: "",
    email: "",
    password: "",
    confirmPassword: ""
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

    if (!formData.businessName.trim()) {
      toast.error("Please enter your business name");
      return;
    }

    setLoading(true);

    try {
      // Sign up the user
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          emailRedirectTo: `${window.location.origin}/business/dashboard`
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

      // Generate business code
      const { data: codeData, error: codeError } = await supabase
        .rpc('generate_business_code');

      if (codeError) {
        console.error('Business code generation error:', codeError);
        // Clean up auth user if code generation fails
        await supabase.auth.signOut();
        throw new Error("Failed to generate business code. Please try again.");
      }

      if (!codeData) {
        await supabase.auth.signOut();
        throw new Error("Failed to generate business code. Please try again.");
      }

      // Create business
      const { error: businessError } = await supabase
        .from('businesses')
        .insert({
          business_name: formData.businessName,
          email: formData.email,
          business_code: codeData,
          owner_user_id: authData.user.id
        });

      if (businessError) {
        console.error('Business creation error:', businessError);
        // Clean up auth user if business creation fails
        await supabase.auth.signOut();
        if (businessError.message.includes('duplicate') || businessError.message.includes('unique')) {
          throw new Error("A business with this email already exists.");
        }
        throw new Error("Failed to create business. Please try again.");
      }

      // Create business owner profile
      const { data: businessData, error: fetchError } = await supabase
        .from('businesses')
        .select('id')
        .eq('owner_user_id', authData.user.id)
        .maybeSingle();

      if (fetchError) {
        console.error('Business fetch error:', fetchError);
        await supabase.auth.signOut();
        throw new Error("Failed to retrieve business information. Please try again.");
      }

      if (!businessData) {
        await supabase.auth.signOut();
        throw new Error("Business not found. Please try again.");
      }

      const { error: profileError } = await supabase
        .from('profiles')
        .insert({
          id: authData.user.id,
          business_id: businessData.id,
          email: formData.email,
          full_name: formData.businessName,
          user_type: 'business_owner'
        });

      if (profileError) {
        console.error('Profile creation error:', profileError);
        await supabase.auth.signOut();
        throw new Error("Failed to create business profile. Please try again.");
      }

      toast.success(`Welcome! Your business code is: ${codeData}`);
      navigate('/business/dashboard');
      
    } catch (error: any) {
      console.error('Signup error:', error);
      toast.error(error.message || "Failed to create business account");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5 p-4">
      <Card className="w-full max-w-md p-8 space-y-6 animate-fade-in">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-r from-primary to-primary-glow mb-4">
            <Building2 className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold">Create Business Account</h1>
          <p className="text-muted-foreground">Start managing customer conversations today</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="businessName">Business Name</Label>
            <Input
              id="businessName"
              type="text"
              placeholder="Enter your business name"
              value={formData.businessName}
              onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="business@example.com"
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
            {loading ? "Creating Account..." : "Create Business Account"}
          </Button>
        </form>

        <div className="text-center space-y-2">
          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link to="/business/login" className="text-primary hover:underline">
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

export default BusinessSignup;