import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import type { AuthUser } from './auth/auth.guards';
import { CustomersService } from './customers/customers.service';
import { ProjectsService } from './projects/projects.service';
import { UsersService } from './users/users.service';

async function run() {
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    const users = app.get(UsersService);
    const customers = app.get(CustomersService);
    const projects = app.get(ProjectsService);

    let nish = await users.findByEmailWithHash('nish');
    if (!nish) {
      const created = await users.create({
        fullName: 'Nish',
        email: 'nish',
        password: '12345678',
        role: 'BD',
      });
      nish = await users.findByEmailWithHash(created.email);
      console.log('Created BD user: nish');
    } else {
      console.log('BD user nish already exists');
    }

    const authNish: AuthUser = { id: nish!.id, role: nish!.role };

    const existingCustomers = await customers.findAll(authNish);
    let cust1Id = existingCustomers.find((c) => c.companyName === 'SolarTech Malaysia Sdn Bhd')?.id;
    if (!cust1Id) {
      const created = await customers.create(authNish, {
        companyName: 'SolarTech Malaysia Sdn Bhd',
        address: 'No. 12, Jalan Teknologi, Cyberjaya',
        stateRegion: 'Selangor',
        pics: [
          {
            fullName: 'Ahmad Faiz',
            phoneNumber: '0123456789',
            email: 'faiz@solartech.my',
            designation: 'Project Manager',
          },
        ],
      });
      cust1Id = created.id;
    }

    let cust2Id = existingCustomers.find((c) => c.companyName === 'Majlis Bandaraya Shah Alam')?.id;
    if (!cust2Id) {
      const created = await customers.create(authNish, {
        companyName: 'Majlis Bandaraya Shah Alam',
        address: 'Wisma MBSA, Persiaran Perbandaran, Shah Alam',
        stateRegion: 'Selangor',
        pics: [
          {
            fullName: 'Nurul Huda',
            phoneNumber: '0198765432',
            email: 'huda@mbsa.gov.my',
            designation: 'Senior Engineer',
          },
        ],
      });
      cust2Id = created.id;
    }

    const existingProjects = await projects.findAll(authNish, {});
    const mockProjects = [
      {
        customerId: cust1Id,
        projectName: 'Cyberjaya Smart Streetlight Phase 1',
        siteLocation: 'Cyberjaya, Selangor',
        productsOffered: ['Solar LED Streetlight', 'Zhaga LCU'],
        projectValue: 250000,
        stage: 'Site Survey / Lux Simulation',
        simulationCount: 5,
      },
      {
        customerId: cust2Id,
        projectName: 'Shah Alam Smart Pole Pilot',
        siteLocation: 'Seksyen 14, Shah Alam',
        productsOffered: ['Smart Pole', 'LED Streetlight'],
        projectValue: 480000,
        stage: 'Technical Eval / POC',
        simulationCount: 10,
      },
      {
        customerId: cust1Id,
        projectName: 'Putrajaya Solar Pathway Lighting',
        siteLocation: 'Precinct 2, Putrajaya',
        productsOffered: ['Solar LED Streetlight'],
        projectValue: 120000,
        stage: 'Quotation Sent',
        simulationCount: 3,
      },
    ];

    for (const mp of mockProjects) {
      if (!existingProjects.some((p) => p.projectName === mp.projectName)) {
        await projects.create(authNish, mp);
        console.log(`Created project: ${mp.projectName} (${mp.simulationCount} simulations)`);
      } else {
        console.log(`Project already exists: ${mp.projectName}`);
      }
    }

    console.log('Seed completed successfully.');
  } finally {
    await app.close();
  }
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
