import { Compass } from "lucide-react";
import { Button, EmptyState } from "@/components/ui";
import Link from "next/link";
export default function NotFound() {
  return <main id="main-content" className="mx-auto grid min-h-dvh max-w-3xl place-items-center p-6"><EmptyState icon={<Compass size={26} />} title="This path is not on the map" description="The page may have moved, or the mission link may no longer be available. No action was taken." action={<div className="flex flex-wrap justify-center gap-2"><Link href="/app"><Button>Open dashboard</Button></Link><Link href="/"><Button variant="outline">Honora home</Button></Link></div>} /></main>;
}
