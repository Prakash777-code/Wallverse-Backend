import { IsNotEmpty, IsString } from "class-validator";

export class GetReportDto{

    @IsString()
    @IsNotEmpty()
    page!:string

    @IsString()
    @IsNotEmpty()
    limit!:string
}