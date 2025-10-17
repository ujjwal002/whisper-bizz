import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { LogOut, MessageSquare, Send } from "lucide-react";
import { toast } from "sonner";

interface Message {
  id: string;
  message: string;
  sender_type: string;
  created_at: string;
}

interface Profile {
  full_name: string;
  business_id: string;
}

const UserChat = () => {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [userId, setUserId] = useState("");
  const [businessId, setBusinessId] = useState("");

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    if (userId && businessId) {
      loadMessages();
      subscribeToMessages();
    }
  }, [userId, businessId]);

  const checkAuth = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/user/login');
        return;
      }

      const { data: profileData } = await supabase
        .from('profiles')
        .select('user_type, full_name, business_id')
        .eq('id', user.id)
        .single();

      if (profileData?.user_type !== 'user') {
        navigate('/');
        return;
      }

      setUserId(user.id);
      setBusinessId(profileData.business_id);
      setProfile(profileData);
    } catch (error) {
      console.error('Auth error:', error);
      navigate('/user/login');
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async () => {
    const { data } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (data) {
      setMessages(data);
    }
  };

  const subscribeToMessages = () => {
    const channel = supabase
      .channel(`user-messages-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `user_id=eq.${userId}`
        },
        (payload) => {
          setMessages((prev) => [...prev, payload.new as Message]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !userId || !businessId) return;

    try {
      const { error } = await supabase
        .from('chat_messages')
        .insert({
          user_id: userId,
          business_id: businessId,
          message: newMessage,
          sender_type: 'user'
        });

      if (error) throw error;

      setNewMessage("");
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error("Failed to send message");
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <div className="container mx-auto p-4 h-screen flex flex-col">
        {/* Header */}
        <Card className="p-4 mb-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-primary-glow bg-clip-text text-transparent">
                Chat Support
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Welcome back, {profile?.full_name}!
              </p>
            </div>
            <Button variant="outline" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </Card>

        {/* Chat Area */}
        <Card className="flex-1 p-4 flex flex-col min-h-0">
          <div className="flex items-center gap-2 mb-4">
            <MessageSquare className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold">Your Conversation</h2>
          </div>

          <Separator className="mb-4" />

          <ScrollArea className="flex-1 mb-4">
            <div className="space-y-3">
              {messages.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  No messages yet. Start the conversation!
                </p>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${
                      msg.sender_type === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <div
                      className={`max-w-[70%] p-3 rounded-lg ${
                        msg.sender_type === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : msg.sender_type === 'ai'
                          ? 'bg-primary/10 border border-primary/20'
                          : 'bg-secondary'
                      }`}
                    >
                      <p className="text-sm">{msg.message}</p>
                      <p className="text-xs opacity-70 mt-1">
                        {msg.sender_type === 'user' ? 'You' : msg.sender_type === 'ai' ? 'AI Assistant' : 'Support'} •{' '}
                        {new Date(msg.created_at).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>

          <form onSubmit={handleSendMessage} className="flex gap-2">
            <Input
              placeholder="Type your message..."
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              className="flex-1"
            />
            <Button 
              type="submit" 
              disabled={!newMessage.trim()}
              className="bg-gradient-to-r from-primary to-primary-glow hover:shadow-lg hover:shadow-primary/50"
            >
              <Send className="w-4 h-4" />
            </Button>
          </form>

          <p className="text-xs text-muted-foreground text-center mt-3">
            Messages are monitored by our support team. You may receive AI-assisted or personal responses.
          </p>
        </Card>
      </div>
    </div>
  );
};

export default UserChat;