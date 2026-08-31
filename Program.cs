namespace webcardata;

public static class Program
{
    static void Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);

        // if you have API controllers, this line needs to exist in your services setup:
        builder.Services.AddControllers();

        var app = builder.Build();

        app.UseDefaultFiles();   // makes "/" serve wwwroot/index.html
        app.UseStaticFiles();    // serves styles.css, script.js, etc. from wwwroot

        app.MapControllers();    // wires up your /api/cardata/backup/... endpoint

        app.Run("http://0.0.0.0:5010/");
        // app.Run();
    }
}
