import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Sparkles, RefreshCw, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { CATEGORIES } from "@/lib/civic";

interface DescriptionGeneratorProps {
  category: string;
  area: string;
  city: string;
  onGenerated: (description: string) => void;
}

export function DescriptionGenerator({ category, area, city, onGenerated }: DescriptionGeneratorProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedDescription, setGeneratedDescription] = useState("");
  const [copied, setCopied] = useState(false);

  const generateDescription = () => {
    setIsGenerating(true);
    
    setTimeout(() => {
      const categoryInfo = CATEGORIES.find(c => c.value === category);
      const categoryName = categoryInfo?.label || category;
      const department = categoryInfo?.department || "relevant department";
      
      const templates = [
        `There is a ${categoryName.toLowerCase()} issue at ${area}, ${city}. This has been causing inconvenience to residents and needs immediate attention from the ${department}. Please resolve this as soon as possible.`,
        
        `A ${categoryName.toLowerCase()} has been reported in ${area}, ${city}. This issue affects daily life and requires prompt action from the ${department}. Requesting immediate resolution.`,
        
        `Urgent: ${categoryName} problem identified at ${area}, ${city}. This is a civic issue that needs to be addressed by the ${department} to ensure public safety and convenience.`,
        
        `This report concerns a ${categoryName.toLowerCase()} at ${area}, ${city}. The situation has persisted for some time and requires intervention from the ${department}. Please take necessary action.`,
        
        `Civic issue reported: ${categoryName} in ${area}, ${city}. This matter falls under the jurisdiction of the ${department} and needs to be resolved for the welfare of the community.`,
        
        `Attention needed: ${categoryName} at ${area}, ${city}. This is affecting the local community and requires the ${department} to take immediate corrective measures.`,
        
        `Report filed for ${categoryName.toLowerCase()} at ${area}, ${city}. Requesting the ${department} to inspect and resolve this issue at the earliest.`,
        
        `There is a concerning ${categoryName.toLowerCase()} situation in ${area}, ${city}. This needs to be brought to the attention of the ${department} for timely resolution.`
      ];

      const randomIndex = Math.floor(Math.random() * templates.length);
      const description = templates[randomIndex];
      
      setGeneratedDescription(description);
      onGenerated(description);
      setIsGenerating(false);
      
      toast.success("Description generated!");
    }, 800);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedDescription);
    setCopied(true);
    toast.success("Copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRegenerate = () => {
    generateDescription();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        <span className="text-sm font-medium">AI Description Generator</span>
        <Badge variant="outline" className="text-[10px]">Beta</Badge>
      </div>
      
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={generateDescription}
          disabled={isGenerating}
          className="flex-1"
        >
          {isGenerating ? (
            <>
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 mr-2" />
              Generate Description
            </>
          )}
        </Button>
        
        {generatedDescription && (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRegenerate}
              title="Regenerate"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopy}
              title="Copy"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </Button>
          </>
        )}
      </div>

      {generatedDescription && (
        <div className="relative">
          <Textarea
            value={generatedDescription}
            onChange={(e) => {
              setGeneratedDescription(e.target.value);
              onGenerated(e.target.value);
            }}
            className="min-h-[100px] text-sm border-primary/30 focus:border-primary"
            placeholder="Generated description will appear here..."
          />
          <div className="absolute top-2 right-2">
            <Badge variant="secondary" className="text-[10px]">AI Generated</Badge>
          </div>
        </div>
      )}
    </div>
  );
}
