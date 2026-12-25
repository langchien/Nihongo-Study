import Link from "next/link"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center py-12">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Không tìm thấy trang (404)</CardTitle>
          <CardDescription>
            Đường dẫn bạn truy cập không tồn tại hoặc đang được chuyển giao ở
            các giai đoạn tiếp theo.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-muted-foreground text-sm">
          Hãy quay lại trang tổng quan hoặc chọn mục cần học từ thanh điều hướng
          bên trái.
        </CardContent>
        <CardFooter>
          <Button render={<Link href="/" />}>Về trang tổng quan</Button>
        </CardFooter>
      </Card>
    </div>
  )
}
