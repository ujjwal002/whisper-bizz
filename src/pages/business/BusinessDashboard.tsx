import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { LogOut, Users, MessageSquare, Copy, Check, Send } from "lucide-react";
import { toast } from "sonner";

interface User {
  id: string;
  full_name: string;
  email: string;
}

interface Message {
  id: string;
  message: string;
  sender_type: string;
  created_at: string;
  user_id: string;
}

interface ChatPreference {
  use_ai_reply: boolean;
}

const BusinessDashboard = () => {
  const navigate = useNavigate();
  const [businessCode, setBusinessCode] = useState("");
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [replyMessage, setReplyMessage] = useState("");
  const [useAI, setUseAI] = useState(true);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [businessId, setBusinessId] = useState("");

  useEffect(() => {
    checkAuth();
    loadBusinessData();
  }, []);

  useEffect(() => {
    if (selectedUser && businessId) {
      loadMessages(selectedUser.id);
      loadChatPreference(selectedUser.id);
      subscribeToMessages(selectedUser.id);
    }
  }, [selectedUser, businessId]);

  const checkAuth = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate('/business/login');
      return;
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('user_type')
      .eq('id', user.id)
      .single();

    if (profile?.user_type !== 'business_owner') {
      navigate('/');
    }
  };

  const loadBusinessData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: business } = await supabase
        .from('businesses')
        .select('id, business_code, business_name')
        .eq('owner_user_id', user.id)
        .single();

      if (business) {
        setBusinessCode(business.business_code);
        setBusinessId(business.id);

        const { data: usersData } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .eq('business_id', business.id)
          .eq('user_type', 'user');

        if (usersData) {
          setUsers(usersData);
        }
      }
    } catch (error) {
      console.error('Error loading business data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (userId: string) => {
    const { data } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (data) {
      setMessages(data);
    }
  };

  const loadChatPreference = async (userId: string) => {
    const { data } = await supabase
      .from('chat_preferences')
      .select('use_ai_reply')
      .eq('user_id', userId)
      .eq('business_id', businessId)
      .single();

    if (data) {
      setUseAI(data.use_ai_reply);
    }
  };

  const subscribeToMessages = (userId: string) => {
    const channel = supabase
      .channel(`messages-${userId}`)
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

  const handleAIToggle = async (checked: boolean) => {
    if (!selectedUser) return;

    setUseAI(checked);

    const { error } = await supabase
      .from('chat_preferences')
      .update({ use_ai_reply: checked })
      .eq('user_id', selectedUser.id)
      .eq('business_id', businessId);

    if (error) {
      toast.error("Failed to update AI preference");
      setUseAI(!checked);
    } else {
      toast.success(checked ? "AI replies enabled" : "Manual replies enabled");
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser || !replyMessage.trim()) return;

    try {
      const { error } = await supabase
        .from('chat_messages')
        .insert({
          user_id: selectedUser.id,
          business_id: businessId,
          message: replyMessage,
          sender_type: 'admin'
        });

      if (error) throw error;

      setReplyMessage("");
      toast.success("Reply sent!");
    } catch (error) {
      console.error('Error sending reply:', error);
      toast.error("Failed to send reply");
    }
  };

  const copyBusinessCode = () => {
    navigator.clipboard.writeText(businessCode);
    setCopied(true);
    toast.success("Business code copied!");
    setTimeout(() => setCopied(false), 2000);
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
                Business Dashboard
              </h1>
              <div className="flex items-center gap-2 mt-2">
                <p className="text-sm text-muted-foreground">Your Business Code:</p>
                <Badge variant="secondary" className="font-mono text-sm">
                  {businessCode}
                </Badge>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={copyBusinessCode}
                  className="h-7 w-7 p-0"
                >
                  {copied ? (
                    <Check className="h-3 w-3 text-primary" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </Button>
              </div>
            </div>
            <Button variant="outline" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </Card>

        {/* Main Content */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4 min-h-0">
          {/* Users List */}
          <Card className="p-4 flex flex-col">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold">Users ({users.length})</h2>
            </div>
            <ScrollArea className="flex-1">
              {users.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  No users yet. Share your business code!
                </p>
              ) : (
                <div className="space-y-2">
                  {users.map((user) => (
                    <Card
                      key={user.id}
                      className={`p-3 cursor-pointer transition-all hover:shadow-md ${
                        selectedUser?.id === user.id
                          ? 'border-primary bg-primary/5'
                          : 'hover:border-primary/50'
                      }`}
                      onClick={() => setSelectedUser(user)}
                    >
                      <p className="font-medium">{user.full_name}</p>
                      <p className="text-xs text-muted-foreground">{user.email}</p>
                    </Card>
                  ))}
                </div>
              )}
            </ScrollArea>
          </Card>

          {/* Chat Area */}
          <Card className="md:col-span-2 p-4 flex flex-col">
            {selectedUser ? (
              <>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-primary" />
                    <h2 className="text-lg font-semibold">{selectedUser.full_name}</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label htmlFor="ai-toggle" className="text-sm">
                      {useAI ? "AI Replies" : "Manual Replies"}
                    </Label>
                    <Switch
                      id="ai-toggle"
                      checked={useAI}
                      onCheckedChange={handleAIToggle}
                    />
                  </div>
                </div>

                <Separator className="mb-4" />

                <ScrollArea className="flex-1 mb-4">
                  <div className="space-y-3">
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${
                          msg.sender_type === 'user' ? 'justify-start' : 'justify-end'
                        }`}
                      >
                        <div
                          className={`max-w-[70%] p-3 rounded-lg ${
                            msg.sender_type === 'user'
                              ? 'bg-secondary'
                              : msg.sender_type === 'ai'
                              ? 'bg-primary/10 border border-primary/20'
                              : 'bg-primary text-primary-foreground'
                          }`}
                        >
                          <p className="text-sm">{msg.message}</p>
                          <p className="text-xs opacity-70 mt-1">
                            {msg.sender_type === 'ai' ? 'AI' : msg.sender_type === 'admin' ? 'You' : 'User'} •{' '}
                            {new Date(msg.created_at).toLocaleTimeString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>

                <form onSubmit={handleSendReply} className="flex gap-2">
                  <Input
                    placeholder={useAI ? "AI will respond automatically" : "Type your reply..."}
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    disabled={useAI}
                  />
                  <Button type="submit" disabled={useAI || !replyMessage.trim()}>
                    <Send className="w-4 h-4" />
                  </Button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-muted-foreground">
                <p>Select a user to view their conversation</p>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default BusinessDashboard;