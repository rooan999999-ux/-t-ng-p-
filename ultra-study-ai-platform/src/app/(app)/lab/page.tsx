"use client";
import dynamic from "next/dynamic";
import { PageHead, Spinner } from "@/components/ui";

const Lab3D = dynamic(() => import("@/components/Lab3D"), { ssr: false, loading: () => <Spinner label="Đang khởi tạo phòng thí nghiệm 3D…" /> });

export default function LabPage() {
  return (
    <div>
      <PageHead title="Phòng thí nghiệm 3D" icon="🧊" desc="Hình học không gian, vectơ Oxyz, dao động – sóng – điện, nguyên tử – phân tử – phản ứng, tế bào – ADN – quang hợp. Xoay, phóng to và tương tác." />
      <Lab3D />
    </div>
  );
}
