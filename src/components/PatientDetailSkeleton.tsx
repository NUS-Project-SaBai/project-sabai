import { Skeleton } from "@/components/ui/skeleton";

export default function PatientDetailSkeleton() {
  return (
    <div className="min-h-dvh flex-1 p-4 sm:p-6 lg:p-8">
      <div className="w-full mx-auto">
        {/* Matches Breadcrumbs height */}
        <Skeleton className="h-5 w-48 mb-6" />
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <Skeleton className="h-8 w-48 mb-4" />
          <Skeleton className="h-4 w-64 mb-2" />
          <Skeleton className="h-4 w-56" />
        </div>
      </div>
    </div>
  );
}
